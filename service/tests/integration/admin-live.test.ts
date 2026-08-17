import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  createAdminOrder,
  createTab,
  createTableSession,
  loginAdmin,
  placeTableOrder,
  testCafeSlug
} from './helpers.js'

describe('CafePOS backend integration', () => {
  let app: FastifyInstance
  let accessToken: string

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await cleanMutableData()
    accessToken = await loginAdmin(app)
  })

  test('creates a table session and rejects invalid session payloads', async () => {
    const valid = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'Integration Guest',
          phone: '9000000001'
        }
      },
      url: `/c/${testCafeSlug}/tables/1/sessions`
    })

    expect(valid.statusCode).toBe(200)
    expect(valid.json()).toMatchObject({
      ok: true,
      outcome: 'created'
    })

    const invalid = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: '',
          phone: 'bad-phone'
        }
      },
      url: `/c/${testCafeSlug}/tables/2/sessions`
    })

    expect(invalid.statusCode).toBe(400)
    expect(invalid.json()).toMatchObject({
      error: {
        code: 'bad_request'
      }
    })
  })

  test('places a customer table order with persisted items and totals', async () => {
    const session = await createTableSession(app, {
      name: 'Order Guest',
      phone: '9000000002',
      tableId: '1'
    })

    const order = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: session.sessionId,
        note: 'less sugar',
        requestedItems: [
          {
            itemId: 'c1',
            portion: null,
            quantity: 2
          }
        ],
        storedIdentity: session.orderIdentity,
        tableId: '1'
      },
      url: `/c/${testCafeSlug}/orders/table`
    })

    expect(order.statusCode).toBe(200)
    const orderBody = order.json()
    expect(orderBody.ok).toBe(true)

    const pageData = await app.inject({
      method: 'GET',
      url: `/c/${testCafeSlug}/tables/1/ordering-page?currentSessionId=${session.sessionId}&isAdminPreview=false`
    })
    const body = pageData.json()
    expect(body.orders).toHaveLength(1)
    expect(body.orders[0]).toMatchObject({
      note: 'less sugar',
      ordered_by_name: 'Order Guest',
      total_cents: 30000
    })
    expect(body.orders[0].order_items).toEqual([
      {
        item_name: 'Espresso',
        line_total_cents: 30000,
        quantity: 2
      }
    ])

    const invalid = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: session.sessionId,
        note: '',
        requestedItems: [],
        storedIdentity: session.orderIdentity,
        tableId: '1'
      },
      url: `/c/${testCafeSlug}/orders/table`
    })

    expect(invalid.statusCode).toBe(400)
  })

  test('admin overview includes active customer orders', async () => {
    await placeTableOrder(app, {
      name: 'Overview Guest',
      phone: '9000000003',
      tableId: '2'
    })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })

    expect(overview.statusCode).toBe(200)
    const body = overview.json()
    expect(body.sessions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          guest_name: 'Overview Guest',
          table_id: '2'
        })
      ])
    )
    expect(body.orders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ordered_by_name: 'Overview Guest',
          table_id: '2',
          total_cents: 15000
        })
      ])
    )
  })

  test('admin creates table orders and starts a session when needed', async () => {
    await createAdminOrder(app, accessToken, {
      customItems: [],
      items: [
        {
          itemId: 'c2',
          portion: null,
          quantity: 1
        }
      ],
      note: '',
      orderType: 'table',
      tableId: '3'
    })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    const body = overview.json()

    expect(body.sessions).toEqual([
      expect.objectContaining({
        guest_name: 'Guest',
        table_id: '3'
      })
    ])
    expect(body.orders).toEqual([
      expect.objectContaining({
        ordered_by_name: 'Admin',
        table_id: '3',
        total_cents: 22000
      })
    ])
  })

  test('admin creates an out-check order', async () => {
    const created = await createAdminOrder(app, accessToken, {
      customItems: [],
      customerName: 'Counter Guest',
      customerPhone: '9222222222',
      items: [
        {
          itemId: 'f1',
          portion: null,
          quantity: 1
        }
      ],
      note: '',
      orderType: 'out'
    })

    expect(created.createdOutCheck).toBe(true)

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    const body = overview.json()
    expect(body.outChecks).toEqual([
      expect.objectContaining({
        customer_name: 'Counter Guest',
        customer_phone: '9222222222',
        orders: [
          expect.objectContaining({
            total_cents: 25000
          })
        ]
      })
    ])
  })

  test('admin updates order status and rejects invalid statuses', async () => {
    const order = await placeTableOrder(app, {
      tableId: '4'
    })

    const updated = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'PATCH',
      payload: {
        status: 'preparing'
      },
      url: `/admin/tables/4/orders/${order.orderId}`
    })

    expect(updated.statusCode).toBe(200)
    expect(updated.json()).toMatchObject({ ok: true })

    const invalid = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'PATCH',
      payload: {
        status: 'ready'
      },
      url: `/admin/tables/4/orders/${order.orderId}`
    })

    expect(invalid.statusCode).toBe(400)
    expect(invalid.json()).toMatchObject({
      error: {
        code: 'bad_request'
      }
    })
  })

  test('clears a table session and archives its active service', async () => {
    const order = await placeTableOrder(app, {
      tableId: '5'
    })

    const cleared = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'DELETE',
      payload: {
        sessionId: order.sessionId
      },
      url: '/admin/tables/5/session'
    })

    expect(cleared.statusCode).toBe(200)
    expect(cleared.json()).toMatchObject({ ok: true })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    const body = overview.json()
    expect(body.sessions).toEqual([])
    expect(body.orders).toEqual([])
  })

  test('closes an out check and removes it from active overview', async () => {
    const outCheck = await createAdminOrder(app, accessToken, {
      customItems: [],
      customerName: 'Close Guest',
      customerPhone: '9333333333',
      items: [
        {
          itemId: 'c1',
          portion: null,
          quantity: 1
        }
      ],
      note: '',
      orderType: 'out'
    })

    const closed = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      url: `/admin/out-checks/${outCheck.outCheckId}/close`
    })

    expect(closed.statusCode).toBe(200)
    expect(closed.json()).toMatchObject({ ok: true })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    expect(overview.json().outChecks).toEqual([])
  })

  test('transfers a table session to a tab idempotently', async () => {
    const order = await placeTableOrder(app, {
      quantity: 2,
      tableId: '6'
    })
    const tab = await createTab(app, accessToken)

    const transfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/tables/6/session/${order.sessionId}/transfer-to-tab`
    })

    expect(transfer.statusCode).toBe(200)
    expect(transfer.json()).toMatchObject({ ok: true })

    const duplicate = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/tables/6/session/${order.sessionId}/transfer-to-tab`
    })
    expect(duplicate.statusCode).toBe(200)

    const detail = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: `/admin/tabs/${tab.id}`
    })
    const body = detail.json()
    expect(body.tab.due_cents).toBe(30000)
    expect(body.charges).toHaveLength(1)
  })

  test('records tab payment and rejects invalid overpayment', async () => {
    const order = await placeTableOrder(app, {
      tableId: '1'
    })
    const tab = await createTab(app, accessToken)
    await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/tables/1/session/${order.sessionId}/transfer-to-tab`
    })

    const payment = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        amountCents: 5000
      },
      url: `/admin/tabs/${tab.id}/payments`
    })
    expect(payment.statusCode).toBe(200)

    const detail = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: `/admin/tabs/${tab.id}`
    })
    expect(detail.json().tab.due_cents).toBe(10000)

    const overpayment = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        amountCents: 20000
      },
      url: `/admin/tabs/${tab.id}/payments`
    })
    expect(overpayment.statusCode).toBe(400)
  })
})

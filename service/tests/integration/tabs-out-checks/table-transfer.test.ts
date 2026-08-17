import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  createTab,
  createTableSession,
  loginAdmin,
  placeTableOrder,
  testCafeSlug
} from '../helpers.js'

describe('tabs and out-checks table transfers', () => {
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

  test('resolves open service requests when a table session is transferred to a tab', async () => {
    const order = await placeTableOrder(app, {
      tableId: '2'
    })

    const serviceRequest = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: order.sessionId,
        note: 'Ready to pay',
        requestType: 'payment'
      },
      url: `/c/${testCafeSlug}/tables/2/service-requests`
    })

    expect(serviceRequest.statusCode).toBe(200)
    expect(serviceRequest.json()).toMatchObject({ ok: true })

    const beforeTransfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })

    expect(beforeTransfer.json().serviceRequests).toEqual([
      expect.objectContaining({
        note: 'Ready to pay',
        session_id: order.sessionId,
        status: 'open',
        table_id: '2'
      })
    ])

    const tab = await createTab(app, accessToken)
    const transfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/tables/2/session/${order.sessionId}/transfer-to-tab`
    })

    expect(transfer.statusCode).toBe(200)
    expect(transfer.json()).toMatchObject({ ok: true })

    const afterTransfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    const overview = afterTransfer.json()

    expect(overview.sessions).toEqual([])
    expect(overview.orders).toEqual([])
    expect(overview.serviceRequests).toEqual([])

    const tabDetail = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: `/admin/tabs/${tab.id}`
    })

    expect(tabDetail.json()).toMatchObject({
      charges: [
        expect.objectContaining({
          amount_cents: 15000,
          order_count: 1,
          source_type: 'table_session',
          table_session_id: order.sessionId
        })
      ],
      tab: {
        due_cents: 15000
      }
    })
  })

  test('rejects transfer for a table session with no positive balance and leaves it active', async () => {
    const session = await createTableSession(app, {
      tableId: '3'
    })
    const tab = await createTab(app, accessToken)

    const transfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/tables/3/session/${session.sessionId}/transfer-to-tab`
    })

    expect(transfer.statusCode).toBe(400)
    expect(transfer.json()).toMatchObject({
      error: {
        code: 'tab_transfer_empty'
      }
    })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })

    expect(overview.json().sessions).toEqual([
      expect.objectContaining({
        id: session.sessionId,
        table_id: '3'
      })
    ])

    const tabDetail = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: `/admin/tabs/${tab.id}`
    })

    expect(tabDetail.json()).toMatchObject({
      charges: [],
      tab: {
        due_cents: 0,
        total_orders: 0
      }
    })
  })
})

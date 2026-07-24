import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  createAdminOrder,
  createTab,
  loginAdmin
} from '../helpers.js'

describe('tabs and out-checks out-check transfers', () => {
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

  test('transfers an out-check to a tab idempotently and removes it from active service', async () => {
    const outCheck = await createAdminOrder(app, accessToken, {
      customItems: [],
      customerName: 'Transfer Guest',
      customerPhone: '9444444444',
      items: [
        {
          itemId: 'c1',
          portion: null,
          quantity: 2
        }
      ],
      note: '',
      orderType: 'out'
    })
    const tab = await createTab(app, accessToken)

    const transfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/out-checks/${outCheck.outCheckId}/transfer-to-tab`
    })

    expect(transfer.statusCode).toBe(200)
    expect(transfer.json()).toMatchObject({ ok: true })

    const duplicate = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/out-checks/${outCheck.outCheckId}/transfer-to-tab`
    })

    expect(duplicate.statusCode).toBe(200)
    expect(duplicate.json()).toMatchObject({ ok: true })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })

    expect(overview.json().outChecks).toEqual([])

    const tabDetail = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: `/admin/tabs/${tab.id}`
    })

    expect(tabDetail.json()).toMatchObject({
      charges: [
        expect.objectContaining({
          amount_cents: 30000,
          order_count: 1,
          out_check_id: outCheck.outCheckId,
          source_type: 'out_check'
        })
      ],
      tab: {
        due_cents: 30000,
        total_orders: 1
      }
    })
  })

  test('rejects transfer for a closed out-check and does not create a tab charge', async () => {
    const outCheck = await createAdminOrder(app, accessToken, {
      customItems: [],
      customerName: 'Closed Transfer Guest',
      customerPhone: '9555555555',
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
    const tab = await createTab(app, accessToken)

    const close = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      url: `/admin/out-checks/${outCheck.outCheckId}/close`
    })

    expect(close.statusCode).toBe(200)

    const transfer = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'POST',
      payload: {
        tabAccountId: tab.id
      },
      url: `/admin/out-checks/${outCheck.outCheckId}/transfer-to-tab`
    })

    expect(transfer.statusCode).toBe(400)
    expect(transfer.json()).toMatchObject({
      error: {
        code: 'out_check_tab_transfer_failed'
      }
    })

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

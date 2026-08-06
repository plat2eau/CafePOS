import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, loginAdmin, testAdmin } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped tabs and out-checks', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('protects tabs, payments, transfers, and out-check receipts by cafe', async () => {
    const fixture = await withIntegrationPool(async (pool) => {
      const created = await createTwoCafeTenantFixture(pool)
      const user = await pool.query<{ id: string }>(
        'select id from public.admin_users where email = $1 limit 1',
        [testAdmin.email]
      )

      for (const cafeId of [created.cafeA.cafeId, created.cafeB.cafeId]) {
        await pool.query(
          `
            insert into public.cafe_memberships (cafe_id, user_id, role, status)
            values ($1, $2, 'admin', 'active')
            on conflict (cafe_id, user_id) do update
            set role = excluded.role,
                status = excluded.status,
                updated_at = now()
          `,
          [cafeId, user.rows[0].id]
        )
      }

      return created
    })
    const accessToken = await loginAdmin(app)
    const cafeAHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeA.cafeId
    }
    const cafeBHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeB.cafeId
    }

    const cafeATabs = await app.inject({
      headers: cafeAHeaders,
      method: 'GET',
      url: '/admin/tabs'
    })
    const cafeBTabs = await app.inject({
      headers: cafeBHeaders,
      method: 'GET',
      url: '/admin/tabs'
    })
    const cafeACreate = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        name: 'Shared Phone A',
        phone: '9777777777'
      },
      url: '/admin/tabs'
    })
    const cafeBCreate = await app.inject({
      headers: cafeBHeaders,
      method: 'POST',
      payload: {
        name: 'Shared Phone B',
        phone: '9777777777'
      },
      url: '/admin/tabs'
    })

    const crossDetail = await app.inject({
      headers: cafeBHeaders,
      method: 'GET',
      url: `/admin/tabs/${fixture.cafeA.tabAccountId}`
    })
    const crossPayment = await app.inject({
      headers: cafeBHeaders,
      method: 'POST',
      payload: {
        amountCents: 1000
      },
      url: `/admin/tabs/${fixture.cafeA.tabAccountId}/payments`
    })
    const crossSessionTransfer = await app.inject({
      headers: cafeBHeaders,
      method: 'POST',
      payload: {
        tabAccountId: fixture.cafeA.tabAccountId
      },
      url: `/admin/tables/${fixture.sharedTableId}/session/${fixture.cafeA.sessionId}/transfer-to-tab`
    })
    const ownSessionTransfer = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        tabAccountId: fixture.cafeA.tabAccountId
      },
      url: `/admin/tables/${fixture.sharedTableId}/session/${fixture.cafeA.sessionId}/transfer-to-tab`
    })
    const ownPayment = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        amountCents: 1000
      },
      url: `/admin/tabs/${fixture.cafeA.tabAccountId}/payments`
    })
    const outOrder = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        customItems: [],
        customerName: 'Phase 03 Out Guest',
        customerPhone: fixture.sharedCustomerPhone,
        items: [
          {
            itemId: fixture.sharedMenuItemId,
            portion: null,
            quantity: 1
          }
        ],
        note: '',
        orderType: 'out'
      },
      url: '/admin/orders'
    })
    const outCheckId = outOrder.json().outCheckId as string
    const crossReceipt = await app.inject({
      headers: cafeBHeaders,
      method: 'GET',
      url: `/admin/out-checks/${outCheckId}/receipt`
    })
    const ownReceipt = await app.inject({
      headers: cafeAHeaders,
      method: 'GET',
      url: `/admin/out-checks/${outCheckId}/receipt`
    })
    const crossOutTransfer = await app.inject({
      headers: cafeBHeaders,
      method: 'POST',
      payload: {
        tabAccountId: fixture.cafeA.tabAccountId
      },
      url: `/admin/out-checks/${outCheckId}/transfer-to-tab`
    })
    const ownOutTransfer = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        tabAccountId: fixture.cafeA.tabAccountId
      },
      url: `/admin/out-checks/${outCheckId}/transfer-to-tab`
    })
    const persisted = await withIntegrationPool((pool) =>
      pool.query<{
        cafe_a_charge_count: string
        cafe_a_payment_count: string
        cafe_a_session_status: string
        cafe_b_charge_count: string
        cafe_b_session_status: string
      }>(
        `
          select
            (select count(*) from public.tab_charges where cafe_id = $1)
              as cafe_a_charge_count,
            (select count(*) from public.tab_payments where cafe_id = $1)
              as cafe_a_payment_count,
            (select status from public.table_sessions where cafe_id = $1 and id = $3)
              as cafe_a_session_status,
            (select count(*) from public.tab_charges where cafe_id = $2)
              as cafe_b_charge_count,
            (select status from public.table_sessions where cafe_id = $2 and id = $4)
              as cafe_b_session_status
        `,
        [fixture.cafeA.cafeId, fixture.cafeB.cafeId, fixture.cafeA.sessionId, fixture.cafeB.sessionId]
      )
    )

    expect(cafeATabs.json().tabs).toEqual([
      expect.objectContaining({ name: 'Phase 03 Cafe A Tab', phone: fixture.sharedCustomerPhone })
    ])
    expect(cafeBTabs.json().tabs).toEqual([
      expect.objectContaining({ name: 'Phase 03 Cafe B Tab', phone: fixture.sharedCustomerPhone })
    ])
    expect(cafeACreate.statusCode).toBe(200)
    expect(cafeBCreate.statusCode).toBe(200)
    expect(crossDetail.statusCode).toBe(404)
    expect(crossPayment.statusCode).toBe(404)
    expect(crossSessionTransfer.statusCode).toBe(404)
    expect(ownSessionTransfer.statusCode).toBe(200)
    expect(ownPayment.statusCode).toBe(200)
    expect(outOrder.statusCode).toBe(200)
    expect(crossReceipt.statusCode).toBe(404)
    expect(ownReceipt.statusCode).toBe(200)
    expect(crossOutTransfer.statusCode).toBe(404)
    expect(ownOutTransfer.statusCode).toBe(200)
    expect(persisted.rows[0]).toEqual({
      cafe_a_charge_count: '2',
      cafe_a_payment_count: '2',
      cafe_a_session_status: 'closed',
      cafe_b_charge_count: '0',
      cafe_b_session_status: 'active'
    })
  })
})

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, loginAdmin, testAdmin } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped admin mutations', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('protects order creation, order updates, item updates, and session clearing by cafe', async () => {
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
    const auditStartedAt = await withIntegrationPool((pool) =>
      pool.query<{ started_at: string }>('select now() as started_at')
    )
    const cafeAHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeA.cafeId
    }
    const cafeBHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeB.cafeId
    }
    const cafeAItem = await withIntegrationPool((pool) =>
      pool.query<{ id: string }>(
        'select id from public.order_items where cafe_id = $1 and order_id = $2 limit 1',
        [fixture.cafeA.cafeId, fixture.cafeA.orderId]
      )
    )
    const createdOrder = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: {
        customItems: [],
        items: [
          {
            itemId: fixture.sharedMenuItemId,
            portion: null,
            quantity: 1
          }
        ],
        note: '',
        orderType: 'table',
        tableId: fixture.sharedTableId
      },
      url: '/admin/orders'
    })
    const crossStatus = await app.inject({
      headers: cafeBHeaders,
      method: 'PATCH',
      payload: {
        status: 'preparing'
      },
      url: `/admin/tables/${fixture.sharedTableId}/orders/${fixture.cafeA.orderId}`
    })
    const ownStatus = await app.inject({
      headers: cafeAHeaders,
      method: 'PATCH',
      payload: {
        status: 'preparing'
      },
      url: `/admin/tables/${fixture.sharedTableId}/orders/${fixture.cafeA.orderId}`
    })
    const crossItem = await app.inject({
      headers: cafeBHeaders,
      method: 'PATCH',
      payload: {
        action: 'remove'
      },
      url: `/admin/orders/${fixture.cafeA.orderId}/items/${cafeAItem.rows[0].id}`
    })
    const ownItem = await app.inject({
      headers: cafeAHeaders,
      method: 'PATCH',
      payload: {
        action: 'remove'
      },
      url: `/admin/orders/${fixture.cafeA.orderId}/items/${cafeAItem.rows[0].id}`
    })
    const crossClear = await app.inject({
      headers: cafeBHeaders,
      method: 'DELETE',
      payload: {
        sessionId: fixture.cafeA.sessionId
      },
      url: `/admin/tables/${fixture.sharedTableId}/session`
    })
    const ownClear = await app.inject({
      headers: cafeAHeaders,
      method: 'DELETE',
      payload: {
        sessionId: fixture.cafeA.sessionId
      },
      url: `/admin/tables/${fixture.sharedTableId}/session`
    })
    const persisted = await withIntegrationPool((pool) =>
      pool.query<{
        cafe_a_order_status: string
        cafe_a_session_status: string
        cafe_b_session_status: string
        created_order_count: string
      }>(
        `
          select
            (select count(*) from public.orders where cafe_id = $1 and ordered_by_name = 'Admin')
              as created_order_count,
            (select status from public.orders where cafe_id = $1 and id = $3)
              as cafe_a_order_status,
            (select status from public.table_sessions where cafe_id = $1 and id = $4)
              as cafe_a_session_status,
            (select status from public.table_sessions where cafe_id = $2 and id = $5)
              as cafe_b_session_status
        `,
        [
          fixture.cafeA.cafeId,
          fixture.cafeB.cafeId,
          fixture.cafeA.orderId,
          fixture.cafeA.sessionId,
          fixture.cafeB.sessionId
        ]
      )
    )
    const audit = await withIntegrationPool((pool) =>
      pool.query<{ action: string; cafe_id: string; metadata: Record<string, unknown> }>(
        `
          select action, cafe_id, metadata
          from public.audit_logs
          where cafe_id = $1
            and created_at >= $2
          order by created_at asc
        `,
        [fixture.cafeA.cafeId, auditStartedAt.rows[0].started_at]
      )
    )

    expect(createdOrder.statusCode).toBe(200)
    expect(createdOrder.json()).toMatchObject({ ok: true })
    expect(crossStatus.statusCode).toBe(404)
    expect(ownStatus.statusCode).toBe(200)
    expect(crossItem.statusCode).toBe(404)
    expect(ownItem.statusCode).toBe(200)
    expect(crossClear.statusCode).toBe(404)
    expect(ownClear.statusCode).toBe(200)
    expect(persisted.rows[0]).toEqual({
      cafe_a_order_status: 'cancelled',
      cafe_a_session_status: 'closed',
      cafe_b_session_status: 'active',
      created_order_count: '1'
    })
    expect(audit.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'order.created_by_admin',
          cafe_id: fixture.cafeA.cafeId
        }),
        expect.objectContaining({
          action: 'order.status_updated',
          cafe_id: fixture.cafeA.cafeId,
          metadata: expect.objectContaining({
            nextStatus: 'preparing'
          })
        }),
        expect.objectContaining({
          action: 'order.item_updated',
          cafe_id: fixture.cafeA.cafeId,
          metadata: expect.objectContaining({
            itemAction: 'remove'
          })
        })
      ])
    )
  })
})

import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, loginAdmin, testAdmin } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped admin reporting', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('returns dashboard metrics and orders for only the selected cafe', async () => {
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
    const cafeADashboard = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeA.cafeId
      },
      method: 'GET',
      url: '/admin/dashboard'
    })
    const cafeBDashboard = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeB.cafeId
      },
      method: 'GET',
      url: '/admin/dashboard'
    })

    expect(cafeADashboard.statusCode).toBe(200)
    expect(cafeBDashboard.statusCode).toBe(200)

    const cafeA = cafeADashboard.json()
    const cafeB = cafeBDashboard.json()

    expect(cafeA).toMatchObject({
      kpis: {
        activeTablesNow: 1,
        orderCount: 1,
        salesCents: 12000
      },
      opsSnapshot: {
        openServiceRequests: 1,
        occupiedTables: 1,
        longestOpenTableSession: expect.objectContaining({
          guestName: 'Phase 03 Cafe A Guest',
          tableId: fixture.sharedTableId
        })
      },
      orders: [
        expect.objectContaining({
          guestName: 'Phase 03 Cafe A Guest',
          id: fixture.cafeA.orderId,
          items: [
            expect.objectContaining({
              itemName: 'Phase 03 Cafe A Coffee'
            })
          ],
          tableLabel: 'Phase 03 Cafe A Table'
        })
      ]
    })
    expect(cafeB).toMatchObject({
      kpis: {
        activeTablesNow: 1,
        orderCount: 1,
        salesCents: 12000
      },
      opsSnapshot: {
        openServiceRequests: 1,
        occupiedTables: 1,
        longestOpenTableSession: expect.objectContaining({
          guestName: 'Phase 03 Cafe B Guest',
          tableId: fixture.sharedTableId
        })
      },
      orders: [
        expect.objectContaining({
          guestName: 'Phase 03 Cafe B Guest',
          id: fixture.cafeB.orderId,
          items: [
            expect.objectContaining({
              itemName: 'Phase 03 Cafe B Coffee'
            })
          ],
          tableLabel: 'Phase 03 Cafe B Table'
        })
      ]
    })
    expect(cafeA.orders.map((order: { id: string }) => order.id)).not.toContain(
      fixture.cafeB.orderId
    )
    expect(cafeB.orders.map((order: { id: string }) => order.id)).not.toContain(
      fixture.cafeA.orderId
    )
  })
})

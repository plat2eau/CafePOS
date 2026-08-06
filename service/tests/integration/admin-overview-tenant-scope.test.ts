import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, loginAdmin, testAdmin } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped admin overview', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('returns active operations for only the selected cafe', async () => {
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
    const cafeAOverview = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeA.cafeId
      },
      method: 'GET',
      url: '/admin/overview'
    })
    const cafeBOverview = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeB.cafeId
      },
      method: 'GET',
      url: '/admin/overview'
    })

    expect(cafeAOverview.statusCode).toBe(200)
    expect(cafeBOverview.statusCode).toBe(200)
    expect(cafeAOverview.json()).toMatchObject({
      sessions: [
        expect.objectContaining({
          guest_name: 'Phase 03 Cafe A Guest',
          id: fixture.cafeA.sessionId,
          table_id: fixture.sharedTableId
        })
      ],
      orders: [
        expect.objectContaining({
          ordered_by_name: 'Phase 03 Cafe A Guest',
          id: fixture.cafeA.orderId,
          table_id: fixture.sharedTableId
        })
      ],
      serviceRequests: [
        expect.objectContaining({
          id: fixture.cafeA.serviceRequestId,
          guest_name: 'Phase 03 Cafe A Guest'
        })
      ]
    })
    expect(cafeBOverview.json()).toMatchObject({
      sessions: [
        expect.objectContaining({
          guest_name: 'Phase 03 Cafe B Guest',
          id: fixture.cafeB.sessionId,
          table_id: fixture.sharedTableId
        })
      ],
      orders: [
        expect.objectContaining({
          ordered_by_name: 'Phase 03 Cafe B Guest',
          id: fixture.cafeB.orderId,
          table_id: fixture.sharedTableId
        })
      ],
      serviceRequests: [
        expect.objectContaining({
          id: fixture.cafeB.serviceRequestId,
          guest_name: 'Phase 03 Cafe B Guest'
        })
      ]
    })
    expect(cafeAOverview.json().orders.map((order: { id: string }) => order.id)).not.toContain(
      fixture.cafeB.orderId
    )
    expect(cafeBOverview.json().orders.map((order: { id: string }) => order.id)).not.toContain(
      fixture.cafeA.orderId
    )
  })
})

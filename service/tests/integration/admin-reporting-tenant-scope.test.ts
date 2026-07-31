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

      await pool.query(
        `
          update public.orders
          set created_at = '2026-07-29T02:00:00Z',
              updated_at = '2026-07-29T02:00:00Z'
          where id = any($1::uuid[])
        `,
        [[created.cafeA.orderId, created.cafeB.orderId]]
      )
      await pool.query(
        `
          insert into public.orders (
            id,
            cafe_id,
            order_type,
            session_id,
            table_id,
            ordered_by_name,
            ordered_by_phone,
            status,
            total_cents,
            created_at,
            updated_at
          )
          values (
            '66666666-6666-4666-8666-666666666666',
            $1,
            'table',
            $2,
            $3,
            'Boundary Guest',
            '',
            'served',
            5000,
            '2026-07-29T00:30:00Z',
            '2026-07-29T00:30:00Z'
          )
          on conflict (id) do update
          set created_at = excluded.created_at,
              updated_at = excluded.updated_at
        `,
        [created.cafeA.cafeId, created.cafeA.sessionId, created.sharedTableId]
      )
      await pool.query(
        `
          insert into public.order_items (
              cafe_id,
              order_id,
              menu_item_id,
              item_name,
              quantity,
              unit_price_cents,
              line_total_cents
            )
          values ($1, '66666666-6666-4666-8666-666666666666', null, 'Too Early Coffee', 1, 5000, 5000)
          on conflict do nothing
        `,
        [created.cafeA.cafeId]
      )

      return created
    })
    const accessToken = await loginAdmin(app)
    const cafeADashboard = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeA.cafeId
      },
      method: 'GET',
      url: '/admin/dashboard?from=1785288600&to=1785375000&timezone=Asia/Kolkata'
    })
    const cafeBDashboard = await app.inject({
      headers: {
        ...adminHeaders(accessToken),
        'x-cafepos-cafe-id': fixture.cafeB.cafeId
      },
      method: 'GET',
      url: '/admin/dashboard?from=1785288600&to=1785375000&timezone=Asia/Kolkata'
    })
    const cafeAReportsHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeA.cafeId
    }
    const cafeBReportsHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeB.cafeId
    }
    const cafeADailySales = await app.inject({
      headers: cafeAReportsHeaders,
      method: 'GET',
      url: '/admin/reports/daily-sales?date=2026-07-29&timezone=Asia/Kolkata'
    })
    const cafeAItemSales = await app.inject({
      headers: cafeAReportsHeaders,
      method: 'GET',
      url: '/admin/reports/item-sales?date=2026-07-29&timezone=Asia/Kolkata'
    })
    const cafeBDailySales = await app.inject({
      headers: cafeBReportsHeaders,
      method: 'GET',
      url: '/admin/reports/daily-sales?date=2026-07-29&timezone=Asia/Kolkata'
    })
    const cafeAOrdersCsv = await app.inject({
      headers: cafeAReportsHeaders,
      method: 'GET',
      url: '/admin/exports/orders.csv?from=1785288600&to=1785375000&timezone=Asia/Kolkata'
    })
    const cafeBOrdersCsv = await app.inject({
      headers: cafeBReportsHeaders,
      method: 'GET',
      url: '/admin/exports/orders.csv?from=1785288600&to=1785375000&timezone=Asia/Kolkata'
    })

    expect(cafeADashboard.statusCode).toBe(200)
    expect(cafeBDashboard.statusCode).toBe(200)
    expect(cafeADailySales.statusCode).toBe(200)
    expect(cafeAItemSales.statusCode).toBe(200)
    expect(cafeBDailySales.statusCode).toBe(200)
    expect(cafeAOrdersCsv.statusCode).toBe(200)
    expect(cafeBOrdersCsv.statusCode).toBe(200)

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
    expect(cafeADailySales.json()).toMatchObject({
      cafeId: fixture.cafeA.cafeId,
      range: {
        date: '2026-07-29',
        timezone: 'Asia/Kolkata'
      },
      totals: {
        netSalesCents: 12000,
        orderCount: 1
      }
    })
    expect(cafeAItemSales.json().items).toEqual([
      expect.objectContaining({
        itemName: 'Phase 03 Cafe A Coffee',
        revenueCents: 12000
      })
    ])
    expect(cafeAItemSales.json().items.map((item: { itemName: string }) => item.itemName)).not.toContain(
      'Too Early Coffee'
    )
    expect(cafeBDailySales.json()).toMatchObject({
      cafeId: fixture.cafeB.cafeId,
      totals: {
        netSalesCents: 12000,
        orderCount: 1
      }
    })
    expect(cafeAOrdersCsv.body).toContain(fixture.cafeA.orderId)
    expect(cafeAOrdersCsv.body).not.toContain('66666666-6666-4666-8666-666666666666')
    expect(cafeAOrdersCsv.body).not.toContain(fixture.cafeB.orderId)
    expect(cafeAOrdersCsv.body).toContain('total_money')
    expect(cafeAOrdersCsv.body).not.toContain('total_cents')
    expect(cafeAOrdersCsv.body).toContain('120.00')
    expect(cafeBOrdersCsv.body).toContain(fixture.cafeB.orderId)
    expect(cafeBOrdersCsv.body).not.toContain(fixture.cafeA.orderId)
  })
})

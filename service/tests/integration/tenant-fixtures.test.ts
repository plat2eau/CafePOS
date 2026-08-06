import { afterAll, describe, expect, test } from 'vitest'

import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('phase 03 tenant fixtures', () => {
  afterAll(async () => {
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('creates two cafes with overlapping business identifiers', async () => {
    await withIntegrationPool(async (pool) => {
      const fixture = await createTwoCafeTenantFixture(pool)
      const cafeIds = [fixture.cafeA.cafeId, fixture.cafeB.cafeId]
      const counts = await pool.query<{
        cafe_id: string
        menu_categories: string
        menu_items: string
        memberships: string
        orders: string
        purchases: string
        service_requests: string
        tab_accounts: string
        table_sessions: string
        tables: string
      }>(
        `
          select
            cafes.id as cafe_id,
            count(distinct memberships.id) as memberships,
            count(distinct tables.id) as tables,
            count(distinct menu_categories.id) as menu_categories,
            count(distinct menu_items.id) as menu_items,
            count(distinct table_sessions.id) as table_sessions,
            count(distinct orders.id) as orders,
            count(distinct service_requests.id) as service_requests,
            count(distinct tab_accounts.id) as tab_accounts,
            count(distinct purchases.id) as purchases
          from public.cafes
          left join public.cafe_memberships as memberships
            on memberships.cafe_id = cafes.id
          left join public.tables
            on tables.cafe_id = cafes.id
          left join public.menu_categories
            on menu_categories.cafe_id = cafes.id
          left join public.menu_items
            on menu_items.cafe_id = cafes.id
          left join public.table_sessions
            on table_sessions.cafe_id = cafes.id
          left join public.orders
            on orders.cafe_id = cafes.id
          left join public.service_requests
            on service_requests.cafe_id = cafes.id
          left join public.tab_accounts
            on tab_accounts.cafe_id = cafes.id
          left join public.purchases
            on purchases.cafe_id = cafes.id
          where cafes.id = any($1::uuid[])
          group by cafes.id
        `,
        [cafeIds]
      )
      const overlap = await pool.query<{
        shared_customer_phone_count: string
        shared_menu_category_count: string
        shared_menu_item_count: string
        shared_table_count: string
      }>(
        `
          select
            (select count(*) from public.tables where id = $1 and cafe_id = any($4::uuid[]))
              as shared_table_count,
            (select count(*) from public.menu_categories where id = $2 and cafe_id = any($4::uuid[]))
              as shared_menu_category_count,
            (select count(*) from public.menu_items where id = $3 and cafe_id = any($4::uuid[]))
              as shared_menu_item_count,
            (select count(*) from public.tab_accounts where phone = $5 and cafe_id = any($4::uuid[]))
              as shared_customer_phone_count
        `,
        [
          fixture.sharedTableId,
          fixture.cafeA.menuCategoryId,
          fixture.sharedMenuItemId,
          cafeIds,
          fixture.sharedCustomerPhone
        ]
      )

      expect(counts.rows).toHaveLength(2)
      expect(counts.rows).toEqual(
        expect.arrayContaining(
          cafeIds.map((cafeId) =>
            expect.objectContaining({
              cafe_id: cafeId,
              memberships: '3',
              menu_categories: '1',
              menu_items: '1',
              orders: '1',
              purchases: '1',
              service_requests: '1',
              tab_accounts: '1',
              table_sessions: '1',
              tables: '1'
            })
          )
        )
      )
      expect(fixture.cafeA.sessionId).not.toBe(fixture.cafeB.sessionId)
      expect(fixture.cafeA.orderId).not.toBe(fixture.cafeB.orderId)
      expect(overlap.rows[0]).toEqual({
        shared_customer_phone_count: '2',
        shared_menu_category_count: '2',
        shared_menu_item_count: '2',
        shared_table_count: '2'
      })
    })
  })
})

import pg from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { getTestCafeId, testAdmin, testCafeSlug, testDatabaseUrl } from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const businessTables = [
  'tables',
  'menu_categories',
  'menu_items',
  'table_sessions',
  'out_checks',
  'orders',
  'order_items',
  'service_requests',
  'vendors',
  'purchase_items',
  'purchases',
  'purchase_lines',
  'tab_accounts',
  'tab_charges',
  'tab_payments'
] as const

const tenantIndexes = [
  'tables_cafe_active_id_idx',
  'menu_categories_cafe_sort_idx',
  'menu_items_cafe_category_sort_idx',
  'menu_items_cafe_available_sort_idx',
  'table_sessions_cafe_table_status_idx',
  'table_sessions_cafe_status_active_idx',
  'out_checks_cafe_status_created_idx',
  'orders_cafe_created_idx',
  'orders_cafe_status_created_idx',
  'orders_cafe_session_idx',
  'orders_cafe_table_idx',
  'orders_cafe_out_check_idx',
  'order_items_cafe_order_idx',
  'service_requests_cafe_status_created_idx',
  'service_requests_cafe_session_idx',
  'service_requests_cafe_table_idx',
  'vendors_cafe_active_name_idx',
  'purchase_items_cafe_active_name_idx',
  'purchases_cafe_purchase_date_idx',
  'purchases_cafe_vendor_idx',
  'purchase_lines_cafe_purchase_idx',
  'tab_accounts_cafe_active_name_idx',
  'tab_charges_cafe_account_created_idx',
  'tab_charges_cafe_table_session_idx',
  'tab_charges_cafe_out_check_idx',
  'tab_payments_cafe_account_created_idx',
  'tab_accounts_cafe_updated_idx',
  'cafe_memberships_cafe_role_status_idx',
  'audit_logs_cafe_action_created_idx'
] as const

const tenantLocalUniqueIndexes = [
  'table_sessions_one_active_per_cafe_table_idx',
  'tab_accounts_cafe_phone_key'
] as const

type SubscriptionPlanExpectation = {
  daily_order_soft_limit: number
  is_active: boolean
}

const subscriptionPlanExpectations: Record<string, SubscriptionPlanExpectation> = {
  cafe_growth: { daily_order_soft_limit: 2000, is_active: true },
  cafe_pro: { daily_order_soft_limit: 5000, is_active: true },
  cafe_starter: { daily_order_soft_limit: 500, is_active: true },
  internal_demo: { daily_order_soft_limit: 500, is_active: true },
  pilot_growth: { daily_order_soft_limit: 1000, is_active: false },
  pilot_starter: { daily_order_soft_limit: 250, is_active: false },
  trial_starter: { daily_order_soft_limit: 100, is_active: true }
}

const secondCafeId = '22222222-2222-4222-8222-222222222222'
let testCafeId = ''

describe('tenant foundation data', () => {
  beforeAll(async () => {
    testCafeId = await getTestCafeId()
  })

  afterAll(async () => {
    await pool.end()
  })

  test('creates an explicit test cafe, settings, and admin membership', async () => {
    const result = await pool.query<{
      cafe_id: string
      display_name: string
      email: string
      membership_role: string
      membership_status: string
      slug: string
      status: string
    }>(
      `
        select
          cafes.id as cafe_id,
          cafes.slug,
          cafes.status,
          settings.display_name,
          users.email,
          memberships.role as membership_role,
          memberships.status as membership_status
        from public.cafes
        join public.cafe_settings as settings on settings.cafe_id = cafes.id
        join public.cafe_memberships as memberships on memberships.cafe_id = cafes.id
        join public.admin_users as users on users.id = memberships.user_id
        where cafes.id = $1
          and users.email = $2
      `,
      [testCafeId, testAdmin.email]
    )

    expect(result.rows).toEqual([
      {
        cafe_id: testCafeId,
        display_name: 'CafePOS Test Cafe',
        email: testAdmin.email,
        membership_role: 'owner',
        membership_status: 'active',
        slug: testCafeSlug,
        status: 'active'
      }
    ])
  })

  test('seeds canonical subscription plans and keeps legacy pilot rows inactive', async () => {
    const result = await pool.query<{
      code: string
      daily_order_soft_limit: number
      is_active: boolean
    }>(
      `
        select code, daily_order_soft_limit, is_active
        from public.plans
        where code = any($1::text[])
      `,
      [Object.keys(subscriptionPlanExpectations)]
    )
    const plansByCode = Object.fromEntries(result.rows.map((row) => [row.code, row]))

    expect(Object.keys(plansByCode).sort()).toEqual(Object.keys(subscriptionPlanExpectations).sort())

    for (const [code, expectation] of Object.entries(subscriptionPlanExpectations)) {
      expect(plansByCode[code]).toMatchObject(expectation)
    }
  })

  test('requires cafe ownership columns on business tables', async () => {
    const result = await pool.query<{
      data_type: string
      is_nullable: string
      table_name: string
    }>(
      `
        select table_name, data_type, is_nullable
        from information_schema.columns
        where table_schema = 'public'
          and table_name = any($1::text[])
          and column_name = 'cafe_id'
        order by table_name
      `,
      [businessTables]
    )

    expect(result.rows).toHaveLength(businessTables.length)
    expect(result.rows).toEqual(
      expect.arrayContaining(
        businessTables.map((tableName) => ({
          data_type: 'uuid',
          is_nullable: 'NO',
          table_name: tableName
        }))
      )
    )
  })

  test('requires explicit cafe ownership for all business rows', async () => {
    for (const tableName of businessTables) {
      const result = await pool.query<{ null_count: string }>(
        `select count(*) as null_count from public.${tableName} where cafe_id is null`
      )

      expect(result.rows[0], tableName).toEqual({ null_count: '0' })
    }
  })

  test('does not keep legacy cafe_id defaults on business tables', async () => {
    const result = await pool.query<{
      column_default: string | null
      table_name: string
    }>(
      `
        select table_name, column_default
        from information_schema.columns
        where table_schema = 'public'
          and table_name = any($1::text[])
          and column_name = 'cafe_id'
        order by table_name
      `,
      [businessTables]
    )

    expect(result.rows).toHaveLength(businessTables.length)
    expect(result.rows.every((row) => row.column_default === null)).toBe(true)
  })

  test('adds tenant-first indexes for business reads', async () => {
    const result = await pool.query<{ indexname: string }>(
      `
        select indexname
        from pg_indexes
        where schemaname = 'public'
          and indexname = any($1::text[])
      `,
      [tenantIndexes]
    )

    expect(result.rows.map((row) => row.indexname).sort()).toEqual([...tenantIndexes].sort())
  })

  test('allows duplicate public table, menu, and tab identifiers across cafes', async () => {
    await pool.query(
      `
        insert into public.cafes (id, slug, name, status)
        values ($1, 'second-cafe', 'Second Cafe', 'active')
        on conflict (id) do nothing
      `,
      [secondCafeId]
    )

    await pool.query(
      `
        insert into public.tables (cafe_id, id, label)
        values ($1, '1', 'Second Cafe Table 1')
        on conflict (cafe_id, id) do update
        set label = excluded.label
      `,
      [secondCafeId]
    )
    await pool.query(
      `
        insert into public.menu_categories (cafe_id, id, name)
        values ($1, 'coffee', 'Second Cafe Coffee')
        on conflict (cafe_id, id) do update
        set name = excluded.name
      `,
      [secondCafeId]
    )
    await pool.query(
      `
        insert into public.menu_items (cafe_id, id, category_id, name, price_cents)
        values ($1, 'c1', 'coffee', 'Second Cafe Espresso', 10000)
        on conflict (cafe_id, id) do update
        set category_id = excluded.category_id,
            name = excluded.name,
            price_cents = excluded.price_cents
      `,
      [secondCafeId]
    )
    await pool.query(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, 'Second Cafe Tab', '9000000001')
        on conflict (cafe_id, phone) do update
        set name = excluded.name
      `,
      [secondCafeId]
    )
    await pool.query(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, 'Test Cafe Tab', '9000000001')
        on conflict (cafe_id, phone) do update
        set name = excluded.name
      `,
      [testCafeId]
    )

    const result = await pool.query<{
      menu_category_count: string
      menu_item_count: string
      tab_phone_count: string
      table_count: string
    }>(
      `
        select
          (
            select count(*)
            from public.tables
            where cafe_id = any($1::uuid[])
              and id = '1'
          ) as table_count,
          (
            select count(*)
            from public.menu_categories
            where cafe_id = any($1::uuid[])
              and id = 'coffee'
          ) as menu_category_count,
          (
            select count(*)
            from public.menu_items
            where cafe_id = any($1::uuid[])
              and id = 'c1'
          ) as menu_item_count,
          (
            select count(*)
            from public.tab_accounts
            where cafe_id = any($1::uuid[])
              and phone = '9000000001'
          ) as tab_phone_count
      `,
      [[testCafeId, secondCafeId]]
    )

    expect(result.rows[0]).toEqual({
      menu_category_count: '2',
      menu_item_count: '2',
      tab_phone_count: '2',
      table_count: '2'
    })
  })

  test('keeps public table, menu, and tab identifiers unique inside one cafe', async () => {
    await pool.query("delete from public.tab_accounts where phone = '9000000002'")
    await pool.query(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, 'Test Cafe Tab', '9000000002')
      `,
      [testCafeId]
    )

    await expect(
      pool.query(
        `
          insert into public.tables (cafe_id, id, label)
          values ($1, '1', 'Duplicate Table 1')
        `,
        [testCafeId]
      )
    ).rejects.toThrow()
    await expect(
      pool.query(
        `
          insert into public.menu_categories (cafe_id, id, name)
          values ($1, 'coffee', 'Duplicate Coffee')
        `,
        [testCafeId]
      )
    ).rejects.toThrow()
    await expect(
      pool.query(
        `
          insert into public.menu_items (cafe_id, id, category_id, name, price_cents)
          values ($1, 'c1', 'coffee', 'Duplicate Espresso', 10000)
        `,
        [testCafeId]
      )
    ).rejects.toThrow()
    await expect(
      pool.query(
        `
          insert into public.tab_accounts (cafe_id, name, phone)
          values ($1, 'Duplicate Tab', '9000000002')
        `,
        [testCafeId]
      )
    ).rejects.toThrow()
  })

  test('replaces global unique indexes with tenant-local unique indexes', async () => {
    const result = await pool.query<{ indexname: string }>(
      `
        select indexname
        from pg_indexes
        where schemaname = 'public'
          and indexname = any($1::text[])
      `,
      [tenantLocalUniqueIndexes]
    )
    const oldGlobalIndexes = await pool.query<{ indexname: string }>(
      `
        select indexname
        from pg_indexes
        where schemaname = 'public'
          and indexname = any($1::text[])
      `,
      [['table_sessions_one_active_per_table_idx', 'tab_accounts_phone_key']]
    )

    expect(result.rows.map((row) => row.indexname).sort()).toEqual(
      [...tenantLocalUniqueIndexes].sort()
    )
    expect(oldGlobalIndexes.rows).toEqual([])
  })
})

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
  is_active: boolean
  monthly_service_session_limit: number
}

const subscriptionPlanExpectations: Record<string, SubscriptionPlanExpectation> = {
  cafe_growth: {
    is_active: true,
    monthly_service_session_limit: 2000
  },
  cafe_pro: {
    is_active: true,
    monthly_service_session_limit: 5000
  },
  cafe_starter: {
    is_active: true,
    monthly_service_session_limit: 500
  },
  internal_demo: {
    is_active: true,
    monthly_service_session_limit: 500
  },
  trial_starter: {
    is_active: true,
    monthly_service_session_limit: 100
  }
}

const planFeatureExpectations = {
  advanced_analytics: false,
  basic_reports: true,
  csv_exports: true,
  multi_outlet: false,
  native_printer_bridge: false,
  purchase_tracking: true,
  tabs: true
} as const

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

  test('seeds canonical subscription plans without retired pilot rows', async () => {
    const result = await pool.query<{
      code: string
      is_active: boolean
      monthly_service_session_limit: number
    }>(
      `
        select code, monthly_service_session_limit, is_active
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

    const retiredPlans = await pool.query<{ code: string }>(
      `
        select code
        from public.plans
        where code = any($1::text[])
      `,
      [['pilot_starter', 'pilot_growth']]
    )

    expect(retiredPlans.rows).toEqual([])
  })

  test('drops legacy daily order limit columns after monthly service-session migration', async () => {
    const result = await pool.query<{ table_name: string }>(
      `
        select table_name
        from information_schema.columns
        where table_schema = 'public'
          and column_name = 'daily_order_soft_limit'
          and table_name = any($1::text[])
        order by table_name asc
      `,
      [['plans', 'cafe_entitlements']]
    )

    expect(result.rows).toEqual([])
  })

  test('drops previous access-token grace columns after session cleanup', async () => {
    const result = await pool.query<{ column_name: string }>(
      `
        select column_name
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'admin_sessions'
          and column_name = any($1::text[])
        order by column_name asc
      `,
      [['previous_access_token_hash', 'previous_access_expires_at']]
    )

    expect(result.rows).toEqual([])
  })

  test('seeds canonical plan feature entitlements', async () => {
    const planCodes = Object.keys(subscriptionPlanExpectations)
    const result = await pool.query<{
      enabled: boolean
      feature_key: keyof typeof planFeatureExpectations
      plan_code: string
    }>(
      `
        select plan_code, feature_key, enabled
        from public.plan_feature_entitlements
        where plan_code = any($1::text[])
          and feature_key = any($2::text[])
      `,
      [planCodes, Object.keys(planFeatureExpectations)]
    )
    const featuresByPlan = new Map<string, Record<string, boolean>>()

    for (const row of result.rows) {
      featuresByPlan.set(row.plan_code, {
        ...(featuresByPlan.get(row.plan_code) ?? {}),
        [row.feature_key]: row.enabled
      })
    }

    expect(result.rows).toHaveLength(planCodes.length * Object.keys(planFeatureExpectations).length)

    for (const planCode of planCodes) {
      expect(featuresByPlan.get(planCode)).toMatchObject(planFeatureExpectations)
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

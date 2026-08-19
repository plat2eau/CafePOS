import type { CafeAccountUsageMetric } from '@cafepos/backend-contract'
import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'

export type ResourceLimitKey =
  | 'activeMenuCategories'
  | 'activeMenuItems'
  | 'activeTables'
  | 'monthlyServiceSessions'
  | 'staffUsers'

type CafeLimitLookupRow = {
  active_live_session_limit: number | null
  max_active_menu_categories: number | null
  max_active_menu_items: number | null
  max_active_tables: number | null
  max_staff_users: number | null
  monthly_service_session_limit: number | null
  plan_code: string | null
  plan_is_active: boolean | null
  websocket_connection_limit: number | null
}

type CafeResourceCounts = Record<ResourceLimitKey, number>

export type CafeResourceLimits = Omit<CafeLimitLookupRow, 'plan_code' | 'plan_is_active'>

const serviceSessionGraceMultiplier = 1.2

export function getServiceSessionBlockAt(limit: number): number {
  return Math.ceil(limit * serviceSessionGraceMultiplier)
}

export async function getCafeResourceLimits(
  pool: pg.Pool,
  cafeId: string,
  options: { requireActivePlan?: boolean } = {}
): Promise<CafeResourceLimits | null> {
  const result = await pool.query<CafeLimitLookupRow>(
    `
      select
        subscriptions.plan_code,
        plans.is_active as plan_is_active,
        coalesce(entitlements.max_staff_users, plans.max_staff_users) as max_staff_users,
        coalesce(entitlements.max_active_tables, plans.max_active_tables) as max_active_tables,
        coalesce(
          entitlements.max_active_menu_categories,
          plans.max_active_menu_categories
        ) as max_active_menu_categories,
        coalesce(entitlements.max_active_menu_items, plans.max_active_menu_items) as max_active_menu_items,
        coalesce(
          entitlements.monthly_service_session_limit,
          plans.monthly_service_session_limit
        ) as monthly_service_session_limit,
        coalesce(
          entitlements.active_live_session_limit,
          plans.active_live_session_limit
        ) as active_live_session_limit,
        coalesce(
          entitlements.websocket_connection_limit,
          plans.websocket_connection_limit
        ) as websocket_connection_limit
      from public.cafes
      left join public.cafe_subscriptions as subscriptions
        on subscriptions.cafe_id = cafes.id
      left join public.plans on plans.code = subscriptions.plan_code
      left join public.cafe_entitlements as entitlements
        on entitlements.cafe_id = cafes.id
      where cafes.id = $1
      limit 1
    `,
    [cafeId]
  )
  const row = result.rows[0]

  if (!row) return null
  if (options.requireActivePlan && (!row.plan_code || !row.plan_is_active)) return null

  return {
    active_live_session_limit: row.active_live_session_limit,
    max_active_menu_categories: row.max_active_menu_categories,
    max_active_menu_items: row.max_active_menu_items,
    max_active_tables: row.max_active_tables,
    max_staff_users: row.max_staff_users,
    monthly_service_session_limit: row.monthly_service_session_limit,
    websocket_connection_limit: row.websocket_connection_limit
  }
}

export async function getCafeResourceCounts(
  pool: pg.Pool,
  cafeId: string
): Promise<CafeResourceCounts> {
  const result = await pool.query<{
    active_menu_categories: number
    active_menu_items: number
    active_tables: number
    monthly_service_sessions: number
    staff_users: number
  }>(
    `
      with subscription_period as (
        select
          coalesce(
            subscriptions.current_period_starts_at,
            date_trunc('month', now())
          ) as starts_at,
          coalesce(
            subscriptions.current_period_ends_at,
            coalesce(
              subscriptions.current_period_starts_at,
              date_trunc('month', now())
            ) + interval '1 month'
          ) as ends_at
        from public.cafes
        left join public.cafe_subscriptions as subscriptions
          on subscriptions.cafe_id = cafes.id
        where cafes.id = $1
        limit 1
      )
      select
        (
          select count(*)::int
          from public.cafe_memberships
          where cafe_id = $1
            and role <> 'owner'
            and status in ('invited', 'active')
        ) as staff_users,
        (
          select count(*)::int
          from public.tables
          where cafe_id = $1
            and is_active = true
        ) as active_tables,
        (
          select count(*)::int
          from public.menu_categories
          where cafe_id = $1
            and is_active = true
        ) as active_menu_categories,
        (
          select count(*)::int
          from public.menu_items
          where cafe_id = $1
            and is_available = true
        ) as active_menu_items,
        (
          select count(*)::int
          from (
            select id
            from public.table_sessions, subscription_period
            where cafe_id = $1
              and created_at >= subscription_period.starts_at
              and created_at < subscription_period.ends_at
            union all
            select id
            from public.out_checks, subscription_period
            where cafe_id = $1
              and created_at >= subscription_period.starts_at
              and created_at < subscription_period.ends_at
          ) as service_sessions
        ) as monthly_service_sessions
    `,
    [cafeId]
  )
  const row = result.rows[0]

  return {
    activeMenuCategories: row?.active_menu_categories ?? 0,
    activeMenuItems: row?.active_menu_items ?? 0,
    activeTables: row?.active_tables ?? 0,
    monthlyServiceSessions: row?.monthly_service_sessions ?? 0,
    staffUsers: row?.staff_users ?? 0
  }
}

export async function getCafeAccountUsageMetrics(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<CafeAccountUsageMetric[]> {
  const [limits, counts] = await Promise.all([
    getCafeResourceLimits(pool, context.cafeId),
    getCafeResourceCounts(pool, context.cafeId)
  ])
  const serviceSessionLimit = limits?.monthly_service_session_limit ?? null

  return [
    {
      enforcement: 'hard',
      key: 'staff',
      label: 'Staff users',
      limit: limits?.max_staff_users ?? null,
      used: counts.staffUsers
    },
    {
      enforcement: 'hard',
      key: 'tables',
      label: 'Active tables',
      limit: limits?.max_active_tables ?? null,
      used: counts.activeTables
    },
    {
      enforcement: 'hard',
      key: 'categories',
      label: 'Active categories',
      limit: limits?.max_active_menu_categories ?? null,
      used: counts.activeMenuCategories
    },
    {
      enforcement: 'hard',
      key: 'items',
      label: 'Available items',
      limit: limits?.max_active_menu_items ?? null,
      used: counts.activeMenuItems
    },
    {
      blockAt: serviceSessionLimit === null ? null : getServiceSessionBlockAt(serviceSessionLimit),
      enforcement: 'soft',
      key: 'serviceSessions',
      label: 'Service sessions this month',
      limit: serviceSessionLimit,
      used: counts.monthlyServiceSessions
    }
  ]
}

export async function isResourceActive(
  pool: pg.Pool,
  input: {
    cafeId: string
    id: string
    resource: 'menuCategory' | 'menuItem' | 'table'
  }
): Promise<boolean> {
  const queries = {
    menuCategory:
      'select is_active as active from public.menu_categories where cafe_id = $1 and id = $2',
    menuItem:
      'select is_available as active from public.menu_items where cafe_id = $1 and id = $2',
    table: 'select is_active as active from public.tables where cafe_id = $1 and id = $2'
  }
  const result = await pool.query<{ active: boolean }>(queries[input.resource], [
    input.cafeId,
    input.id
  ])

  return result.rows[0]?.active ?? false
}

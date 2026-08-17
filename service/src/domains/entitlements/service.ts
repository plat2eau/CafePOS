import type { CafeStatus } from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { assertTenantHttpRateLimit } from './rate-limit.js'

type CafeLicenseRow = {
  cafe_status: CafeStatus
  plan_code: string | null
  plan_is_active: boolean | null
  subscription_status: Exclude<CafeStatus, 'setup'> | null
}

type CafeLimitRow = {
  active_live_session_limit: number
  daily_order_soft_limit: number
  max_active_menu_categories: number
  max_active_menu_items: number
  max_active_tables: number
  max_staff_users: number
  websocket_connection_limit: number
}

type CafeLicenseState = {
  cafeStatus: CafeStatus
  effectiveStatus: CafeStatus
  hasActivePlan: boolean
}

type CafeMutationCapability = 'operational' | 'staff_invite'

const disabledMessage =
  'This cafe is disabled. Contact support to reactivate the account before making changes.'
const setupMessage =
  'This cafe is still being set up. Activate the cafe before making operational changes.'
const pastDueStaffInviteMessage =
  'Staff invitations are paused while this cafe is past due. Contact support to update the account.'
const missingActivePlanMessage =
  'This cafe does not have an active plan. Contact support to activate a plan before opening the workspace.'

function limitMessage(resource: string, limit: number): string {
  return `This cafe has reached its plan limit of ${limit} ${resource}. Contact support to adjust the plan.`
}

function forbidden(reply: FastifyReply, message: string): void {
  reply.status(403).send({
    error: {
      code: 'forbidden',
      message,
      requestId: reply.request.id
    }
  })
}

export function getCafeMutationBlockedMessage(
  state: CafeLicenseState,
  capability: CafeMutationCapability
): string | null {
  if (state.cafeStatus === 'setup' || state.effectiveStatus === 'setup') {
    return setupMessage
  }

  if (state.cafeStatus === 'disabled' || state.effectiveStatus === 'disabled') {
    return disabledMessage
  }

  if (capability === 'staff_invite' && state.effectiveStatus === 'past_due') {
    return pastDueStaffInviteMessage
  }

  return null
}

export async function getCafeLicenseState(
  pool: pg.Pool,
  cafeId: string
): Promise<CafeLicenseState | null> {
  const result = await pool.query<CafeLicenseRow>(
    `
      select
        cafes.status as cafe_status,
        subscriptions.plan_code,
        plans.is_active as plan_is_active,
        subscriptions.status as subscription_status
      from public.cafes
      left join public.cafe_subscriptions as subscriptions
        on subscriptions.cafe_id = cafes.id
      left join public.plans on plans.code = subscriptions.plan_code
      where cafes.id = $1
      limit 1
    `,
    [cafeId]
  )
  const row = result.rows[0]

  if (!row) {
    return null
  }

  return {
    cafeStatus: row.cafe_status,
    effectiveStatus: row.cafe_status === 'disabled' ? 'disabled' : row.subscription_status ?? row.cafe_status,
    hasActivePlan: Boolean(row.plan_code && row.plan_is_active)
  }
}

export async function getCafeResourceLimits(pool: pg.Pool, cafeId: string): Promise<CafeLimitRow | null> {
  const result = await pool.query<CafeLimitRow>(
    `
      select
        coalesce(entitlements.max_staff_users, plans.max_staff_users) as max_staff_users,
        coalesce(entitlements.max_active_tables, plans.max_active_tables) as max_active_tables,
        coalesce(
          entitlements.max_active_menu_categories,
          plans.max_active_menu_categories
        ) as max_active_menu_categories,
        coalesce(entitlements.max_active_menu_items, plans.max_active_menu_items) as max_active_menu_items,
        coalesce(entitlements.daily_order_soft_limit, plans.daily_order_soft_limit) as daily_order_soft_limit,
        coalesce(
          entitlements.active_live_session_limit,
          plans.active_live_session_limit
        ) as active_live_session_limit,
        coalesce(
          entitlements.websocket_connection_limit,
          plans.websocket_connection_limit
        ) as websocket_connection_limit
      from public.cafes
      join public.cafe_subscriptions as subscriptions
        on subscriptions.cafe_id = cafes.id
      join public.plans on plans.code = subscriptions.plan_code
        and plans.is_active = true
      left join public.cafe_entitlements as entitlements
        on entitlements.cafe_id = cafes.id
      where cafes.id = $1
      limit 1
    `,
    [cafeId]
  )

  return result.rows[0] ?? null
}

async function countCafeResource(pool: pg.Pool, cafeId: string, resource: string): Promise<number> {
  const queries = {
    activeMenuCategories:
      'select count(*)::int as count from public.menu_categories where cafe_id = $1 and is_active = true',
    activeMenuItems:
      'select count(*)::int as count from public.menu_items where cafe_id = $1 and is_available = true',
    activeTables: 'select count(*)::int as count from public.tables where cafe_id = $1 and is_active = true',
    // TODO(subscription-main-plan): replace this legacy order-row counter with billing-period
    // service-session usage from table_sessions plus out_checks.
    dailyOrders: `
      select count(*)::int as count
      from public.orders
      where cafe_id = $1
        and created_at >= date_trunc('day', now())
        and created_at < date_trunc('day', now()) + interval '1 day'
    `,
    staffUsers: `
      select count(*)::int as count
      from public.cafe_memberships
      where cafe_id = $1
        and role <> 'owner'
        and status in ('invited', 'active')
    `
  } satisfies Record<string, string>
  const result = await pool.query<{ count: number }>(queries[resource as keyof typeof queries], [cafeId])

  return result.rows[0]?.count ?? 0
}

async function isResourceActive(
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

export async function assertCafeCanMutate(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  capability: CafeMutationCapability = 'operational'
): Promise<string | null> {
  const state = await getCafeLicenseState(pool, context.cafeId)

  if (!state) {
    return 'Cafe was not found.'
  }

  const statusBlockedMessage = getCafeMutationBlockedMessage(state, capability)

  if (statusBlockedMessage) {
    return statusBlockedMessage
  }

  if (!state.hasActivePlan) {
    return missingActivePlanMessage
  }

  if (capability === 'staff_invite') {
    return assertCafeWithinLimit(pool, context, 'staffUsers')
  }

  return null
}

async function assertCafeWithinLimit(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  resource: 'activeMenuCategories' | 'activeMenuItems' | 'activeTables' | 'dailyOrders' | 'staffUsers'
): Promise<string | null> {
  const limits = await getCafeResourceLimits(pool, context.cafeId)

  if (!limits) return 'Cafe was not found.'

  const count = await countCafeResource(pool, context.cafeId, resource)
  const config = {
    activeMenuCategories: {
      label: 'active menu categories',
      limit: limits.max_active_menu_categories
    },
    activeMenuItems: {
      label: 'active menu items',
      limit: limits.max_active_menu_items
    },
    activeTables: {
      label: 'active tables',
      limit: limits.max_active_tables
    },
    dailyOrders: {
      label: 'orders today',
      limit: limits.daily_order_soft_limit
    },
    staffUsers: {
      label: 'staff users',
      limit: limits.max_staff_users
    }
  }[resource]

  return count >= config.limit ? limitMessage(config.label, config.limit) : null
}

export async function assertCafeCanCreateTable(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  return assertCafeWithinLimit(pool, context, 'activeTables')
}

export async function assertCafeCanActivateTable(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  tableId: string
): Promise<string | null> {
  return (await isResourceActive(pool, { cafeId: context.cafeId, id: tableId, resource: 'table' }))
    ? null
    : assertCafeWithinLimit(pool, context, 'activeTables')
}

export async function assertCafeCanCreateMenuCategory(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  return assertCafeWithinLimit(pool, context, 'activeMenuCategories')
}

export async function assertCafeCanActivateMenuCategory(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  categoryId: string
): Promise<string | null> {
  return (await isResourceActive(pool, {
    cafeId: context.cafeId,
    id: categoryId,
    resource: 'menuCategory'
  }))
    ? null
    : assertCafeWithinLimit(pool, context, 'activeMenuCategories')
}

export async function assertCafeCanCreateMenuItem(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  return assertCafeWithinLimit(pool, context, 'activeMenuItems')
}

export async function assertCafeCanActivateMenuItem(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  itemId: string
): Promise<string | null> {
  return (await isResourceActive(pool, { cafeId: context.cafeId, id: itemId, resource: 'menuItem' }))
    ? null
    : assertCafeWithinLimit(pool, context, 'activeMenuItems')
}

export async function assertCafeCanPlaceOrder(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  return assertCafeWithinLimit(pool, context, 'dailyOrders')
}

export function createRequireCafeMutation(
  database: Database,
  capability: CafeMutationCapability = 'operational'
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.cafe) {
      return forbidden(reply, 'Cafe context is required.')
    }

    const blockedMessage = await assertCafeCanMutate(database.pool, request.cafe, capability)

    if (blockedMessage) {
      return forbidden(reply, blockedMessage)
    }

    const rateLimitMessage = assertTenantHttpRateLimit({
      cafeId: request.cafe.cafeId,
      userId: request.cafe.userId
    })

    if (rateLimitMessage) {
      return reply.status(429).send({
        error: {
          code: 'request_error',
          message: rateLimitMessage,
          requestId: request.id
        }
      })
    }
  }
}

import type { CafeStatus } from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { currentCafeSubscriptionJoinSql } from '../subscriptions/current-subscription.js'
import { assertTenantHttpRateLimit } from './rate-limit.js'
import {
  getCafeResourceCounts,
  getCafeResourceLimits,
  getServiceSessionBlockAt,
  isResourceActive,
  type ResourceLimitKey
} from './resource-usage.js'

type CafeLicenseRow = {
  cafe_status: CafeStatus
  plan_code: string | null
  plan_is_active: boolean | null
  subscription_status: Exclude<CafeStatus, 'setup'> | null
}

type CafeLicenseState = {
  cafeStatus: CafeStatus
  effectiveStatus: CafeStatus
  hasActivePlan: boolean
}

type CafeMutationCapability = 'operational' | 'staff_invite'
type HardResourceLimitKey = Exclude<ResourceLimitKey, 'monthlyServiceSessions'>

const disabledMessage =
  'This cafe is disabled. Contact support to reactivate the account before making changes.'
const setupMessage =
  'This cafe is still being set up. Activate the cafe before making operational changes.'
const pastDueStaffInviteMessage =
  'Staff invitations are paused while this cafe is past due. Contact support to update the account.'
export const missingActivePlanMessage =
  'This cafe does not have an active plan. Contact support to activate a plan before opening the workspace.'

function limitMessage(resource: string, limit: number): string {
  return `This cafe has reached its plan limit of ${limit} ${resource}. Contact support to adjust the plan.`
}

function serviceSessionGraceMessage(limit: number): string {
  return `This cafe has reached its plan grace limit of ${limit} service sessions this billing period. Contact support to adjust the plan before opening more service sessions.`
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
      ${currentCafeSubscriptionJoinSql}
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
  resource: HardResourceLimitKey
): Promise<string | null> {
  const limits = await getCafeResourceLimits(pool, context.cafeId, {
    requireActivePlan: true
  })

  if (!limits) return 'Cafe was not found.'

  const counts = await getCafeResourceCounts(pool, context.cafeId)
  const config = {
    activeMenuCategories: {
      label: 'active menu categories',
      limit: limits.max_active_menu_categories,
      used: counts.activeMenuCategories
    },
    activeMenuItems: {
      label: 'active menu items',
      limit: limits.max_active_menu_items,
      used: counts.activeMenuItems
    },
    activeTables: {
      label: 'active tables',
      limit: limits.max_active_tables,
      used: counts.activeTables
    },
    staffUsers: {
      label: 'staff users',
      limit: limits.max_staff_users,
      used: counts.staffUsers
    }
  }[resource]

  if (config.limit === null) return null

  return config.used >= config.limit ? limitMessage(config.label, config.limit) : null
}

async function assertCafeWithinServiceSessionGraceLimit(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  const limits = await getCafeResourceLimits(pool, context.cafeId, {
    requireActivePlan: true
  })

  if (!limits) return 'Cafe was not found.'
  if (limits.monthly_service_session_limit === null) return null

  const counts = await getCafeResourceCounts(pool, context.cafeId)
  const blockAt = getServiceSessionBlockAt(limits.monthly_service_session_limit)

  return counts.monthlyServiceSessions >= blockAt ? serviceSessionGraceMessage(blockAt) : null
}

export async function assertCafeCanOpenTableServiceSession(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  tableId: string
): Promise<string | null> {
  const result = await pool.query<{
    is_active: boolean
    session_id: string | null
  }>(
    `
      select
        tables.is_active,
        table_sessions.id as session_id
      from public.tables
      left join public.table_sessions on table_sessions.cafe_id = tables.cafe_id
        and table_sessions.table_id = tables.id
        and table_sessions.status = 'active'
      where tables.cafe_id = $1
        and tables.id = $2
      limit 1
    `,
    [context.cafeId, tableId]
  )
  const table = result.rows[0]

  if (!table || !table.is_active || table.session_id) return null

  return assertCafeWithinServiceSessionGraceLimit(pool, context)
}

export async function assertCafeCanCreateOutServiceSession(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>
): Promise<string | null> {
  return assertCafeWithinServiceSessionGraceLimit(pool, context)
}

export async function assertCafeCanCreateServiceSessionForAdminOrder(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId'>,
  input: unknown
): Promise<string | null> {
  const order = input as { orderType?: unknown; outCheckId?: unknown; tableId?: unknown }

  if (order.orderType === 'table' && typeof order.tableId === 'string') {
    return assertCafeCanOpenTableServiceSession(pool, context, order.tableId)
  }

  if (order.orderType === 'out' && !order.outCheckId) {
    return assertCafeCanCreateOutServiceSession(pool, context)
  }

  return null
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

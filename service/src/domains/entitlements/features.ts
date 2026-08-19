import type { CafeAccountFeature } from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { currentCafeSubscriptionJoinSql } from '../subscriptions/current-subscription.js'
import {
  cafeFeatureDefinitions,
  getCafeFeatureDefinition,
  getCafeFeatureDefinitionByDbKey,
  type CafeFeatureKey,
  type CafeFeatureSource
} from './feature-definitions.js'
import {
  getCafeLicenseState,
  getCafeMutationBlockedMessage,
  missingActivePlanMessage
} from './service.js'

type CafeFeatureEntitlementRow = {
  enabled: boolean
  feature_key: string
  source: CafeFeatureSource
}

function featureDefinitionValuesSql() {
  return cafeFeatureDefinitions
    .map((_, index) => `($${index + 2}::text)`)
    .join(', ')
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

export async function getCafeFeatureEntitlements(
  pool: pg.Pool,
  cafeId: string
): Promise<CafeAccountFeature[]> {
  const dbKeys = cafeFeatureDefinitions.map((feature) => feature.dbKey)
  const result = await pool.query<CafeFeatureEntitlementRow>(
    `
      with definitions(feature_key) as (
        values ${featureDefinitionValuesSql()}
      )
      select
        definitions.feature_key,
        coalesce(overrides.enabled, plan_features.enabled, false) as enabled,
        case
          when overrides.feature_key is not null then 'override'
          when plan_features.feature_key is not null then 'plan'
          else 'fallback'
        end as source
      from public.cafes
      cross join definitions
      ${currentCafeSubscriptionJoinSql}
      left join public.plans
        on plans.code = subscriptions.plan_code
      left join public.plan_feature_entitlements as plan_features
        on plan_features.plan_code = subscriptions.plan_code
       and plan_features.feature_key = definitions.feature_key
       and plans.is_active = true
      left join public.cafe_feature_entitlement_overrides as overrides
        on overrides.cafe_id = cafes.id
       and overrides.feature_key = definitions.feature_key
      where cafes.id = $1
      order by definitions.feature_key asc
    `,
    [cafeId, ...dbKeys]
  )

  return result.rows.flatMap((row) => {
    const definition = getCafeFeatureDefinitionByDbKey(row.feature_key)

    return definition
      ? [
          {
            enabled: row.enabled,
            key: definition.key,
            label: definition.label,
            source: row.source
          }
        ]
      : []
  })
}

export async function hasCafeFeature(
  pool: pg.Pool,
  cafeId: string,
  feature: CafeFeatureKey
): Promise<boolean> {
  const entitlements = await getCafeFeatureEntitlements(pool, cafeId)

  return entitlements.find((entitlement) => entitlement.key === feature)?.enabled ?? false
}

export async function assertCafeCanUseFeature(
  pool: pg.Pool,
  context: Pick<CafeRequestContext, 'cafeId' | 'role'>,
  feature: CafeFeatureKey
): Promise<string | null> {
  const state = await getCafeLicenseState(pool, context.cafeId)
  const definition = getCafeFeatureDefinition(feature)

  if (!state) {
    return 'Cafe was not found.'
  }

  const statusBlockedMessage = getCafeMutationBlockedMessage(state, 'operational')

  if (statusBlockedMessage) {
    return statusBlockedMessage
  }

  if (!state.hasActivePlan) {
    return missingActivePlanMessage
  }

  if (definition.allowedRoles && !definition.allowedRoles.includes(context.role)) {
    return `${definition.label} require owner or admin access.`
  }

  return (await hasCafeFeature(pool, context.cafeId, feature))
    ? null
    : `This plan does not include ${definition.label}. Contact support to adjust the plan.`
}

export function createRequireCafeFeature(database: Database, feature: CafeFeatureKey) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (reply.sent) {
      return
    }

    if (!request.cafe) {
      return forbidden(reply, 'Cafe context is required.')
    }

    const blockedMessage = await assertCafeCanUseFeature(database.pool, request.cafe, feature)

    if (blockedMessage) {
      return forbidden(reply, blockedMessage)
    }
  }
}

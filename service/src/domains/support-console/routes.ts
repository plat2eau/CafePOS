import type { FastifyInstance } from 'fastify'

import type { ServiceConfig } from '../../infra/config/env.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeSupportAuditEvent } from '../audit-log/route-helpers.js'
import { expireDueTrials } from '../subscriptions/trials.js'
import { registerCustomerSuccessRoutes } from './customer-success-routes.js'
import { updateSupportCafeEntitlements } from './entitlements-repository.js'
import {
  createRequireSupportKey,
  error,
  statusSchema,
  updateEntitlementsSchema,
  updateSubscriptionSchema
} from './route-helpers.js'
import {
  getSupportCafe,
  listSupportCafes,
  updateSupportCafeSubscription
} from './repository.js'

type SupportConsoleRoutesOptions = {
  config: Pick<ServiceConfig, 'SUPPORT_CONSOLE_KEY'>
  database: Database
}

export async function registerSupportConsoleRoutes(
  app: FastifyInstance,
  options: SupportConsoleRoutesOptions
): Promise<void> {
  const requireSupportKey = createRequireSupportKey(options.config)

  app.get('/support/cafes', { preHandler: requireSupportKey }, async (request, reply) => {
    const query = request.query as { search?: string; status?: string }
    const parsedStatus = query.status ? statusSchema.safeParse(query.status) : null

    if (parsedStatus && !parsedStatus.success) {
      return error(reply, 400, 'bad_request', 'Invalid cafe status filter.')
    }

    return listSupportCafes(options.database.pool, {
      search: query.search?.trim() || undefined,
      status: parsedStatus?.data
    })
  })

  app.get('/support/cafes/:cafeId', { preHandler: requireSupportKey }, async (request, reply) => {
    const params = request.params as { cafeId?: string }
    const cafe = await getSupportCafe(options.database.pool, String(params.cafeId ?? ''))

    return cafe ?? error(reply, 404, 'not_found', 'Cafe was not found.')
  })

  app.patch(
    '/support/cafes/:cafeId/subscription',
    { preHandler: requireSupportKey },
    async (request, reply) => {
      const params = request.params as { cafeId?: string }
      const parsed = updateSubscriptionSchema.safeParse(request.body)

      if (!parsed.success) {
        return error(reply, 400, 'bad_request', 'Invalid subscription update payload.')
      }

      const cafe = await updateSupportCafeSubscription(
        options.database.pool,
        String(params.cafeId ?? ''),
        parsed.data
      )

      if (!cafe) return error(reply, 404, 'not_found', 'Cafe was not found.')

      await writeSupportAuditEvent(options.database, request, {
        action: 'support.subscription_updated',
        cafeId: cafe.cafe.id,
        entityId: cafe.cafe.id,
        entityType: 'cafe_subscription',
        metadata: {
          planCode: parsed.data.planCode,
          status: parsed.data.status,
          trialEndsAt: parsed.data.trialEndsAt
        },
        summary: 'Support updated cafe subscription status.'
      })
      return cafe
    }
  )

  app.post('/support/trials/expire-due', { preHandler: requireSupportKey }, async (request) => {
    const result = await expireDueTrials(options.database.pool)

    for (const trial of result.expired) {
      await writeSupportAuditEvent(options.database, request, {
        action: 'support.trial_expired',
        cafeId: trial.cafeId,
        entityId: trial.cafeId,
        entityType: 'cafe_subscription',
        metadata: {
          planCode: trial.planCode,
          trialEndsAt: trial.trialEndsAt
        },
        summary: 'Support expired a due trial subscription.'
      })
    }

    return result
  })

  app.patch(
    '/support/cafes/:cafeId/entitlements',
    { preHandler: requireSupportKey },
    async (request, reply) => {
      const params = request.params as { cafeId?: string }
      const parsed = updateEntitlementsSchema.safeParse(request.body)

      if (!parsed.success) {
        return error(reply, 400, 'bad_request', 'Invalid entitlement override payload.')
      }

      const entitlements = await updateSupportCafeEntitlements(
        options.database.pool,
        String(params.cafeId ?? ''),
        parsed.data
      )

      if (!entitlements) return error(reply, 404, 'not_found', 'Cafe was not found.')

      const cafe = await getSupportCafe(options.database.pool, String(params.cafeId ?? ''))

      await writeSupportAuditEvent(options.database, request, {
        action: 'support.entitlements_updated',
        cafeId: String(params.cafeId ?? ''),
        entityId: String(params.cafeId ?? ''),
        entityType: 'cafe_entitlements',
        metadata: parsed.data,
        summary: 'Support updated cafe entitlement overrides.'
      })
      return cafe
    }
  )

  await registerCustomerSuccessRoutes(app, options)
}

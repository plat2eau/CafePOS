import { placeTableOrderRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import {
  assertCafeCanMutate,
  assertCafeCanPlaceOrder
} from '../entitlements/service.js'
import { assertTenantHttpRateLimit } from '../entitlements/rate-limit.js'
import { badRequest, resolveGuestTenantScope } from './route-context.js'
import { placeTableOrder } from './repository.js'
import { registerGuestSessionRoutes } from './session-routes.js'

export type LiveOrderingRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerLiveOrderingRoutes(
  app: FastifyInstance,
  options: LiveOrderingRoutesOptions
): Promise<void> {
  await registerGuestSessionRoutes(app, options)

  const orderHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = placeTableOrderRequestSchema.safeParse(request.body)
    const scope = await resolveGuestTenantScope(options.database, request, reply)

    if (!parsed.success) {
      return reply.status(400).send(badRequest(request.id, 'Invalid table order payload.'))
    }

    if (!scope) {
      return undefined
    }

    const rateLimitMessage = assertTenantHttpRateLimit(scope)

    if (rateLimitMessage) {
      return reply.status(429).send({
        error: {
          code: 'request_error',
          message: rateLimitMessage,
          requestId: request.id
        }
      })
    }

    const blockedMessage = await assertCafeCanMutate(options.database.pool, scope)

    if (blockedMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: blockedMessage,
          requestId: request.id
        }
      })
    }

    const limitMessage = await assertCafeCanPlaceOrder(options.database.pool, scope)

    if (limitMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: limitMessage,
          requestId: request.id
        }
      })
    }

    const result = await placeTableOrder(options.database.pool, scope, parsed.data, request.id)

    if (result.ok) {
      invalidateAdminOverviewCache({ cafeId: scope.cafeId })
      options.liveHub.broadcastAdminOverviewChanged({
        cafeId: scope.cafeId,
        reason: 'table_order_placed'
      })
      options.liveHub.broadcastTableOrdersChanged({
        cafeId: scope.cafeId,
        tableId: parsed.data.tableId,
        sessionId: parsed.data.currentSessionId ?? null
      })
    }

    return result
  }

  app.post('/orders/table', orderHandler)
  app.post('/c/:cafeSlug/orders/table', orderHandler)
}

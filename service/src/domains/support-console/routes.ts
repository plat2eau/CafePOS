import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import type { ServiceConfig } from '../../infra/config/env.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeSupportAuditEvent } from '../audit-log/route-helpers.js'
import {
  getSupportCafe,
  listSupportCafes,
  updateSupportCafeSubscription
} from './repository.js'

type SupportConsoleRoutesOptions = {
  config: Pick<ServiceConfig, 'SUPPORT_CONSOLE_KEY'>
  database: Database
}

const statusSchema = z.enum(['trialing', 'active', 'past_due', 'disabled'])
const updateSubscriptionSchema = z.object({
  notes: z.string().max(2000).nullable().optional(),
  planCode: z.string().regex(/^[a-z0-9]([a-z0-9_]*[a-z0-9])?$/).optional(),
  status: statusSchema
})

function headerValue(request: FastifyRequest, name: string) {
  const value = request.headers[name]

  return Array.isArray(value) ? value[0] : value
}

function error(reply: FastifyReply, statusCode: number, code: string, message: string) {
  return reply.status(statusCode).send({
    error: {
      code,
      message,
      requestId: reply.request.id
    }
  })
}

export async function registerSupportConsoleRoutes(
  app: FastifyInstance,
  options: SupportConsoleRoutesOptions
): Promise<void> {
  const requireSupportKey = async (request: FastifyRequest, reply: FastifyReply) => {
    const configuredKey = options.config.SUPPORT_CONSOLE_KEY
    const providedKey = headerValue(request, 'x-cafepos-support-key')

    if (!configuredKey) {
      return error(reply, 404, 'not_found', 'Support console is not enabled.')
    }

    if (providedKey !== configuredKey) {
      return error(reply, 401, 'unauthorized', 'Support console access is required.')
    }
  }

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

  app.patch('/support/cafes/:cafeId/subscription', { preHandler: requireSupportKey }, async (request, reply) => {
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
        status: parsed.data.status
      },
      summary: 'Support updated cafe subscription status.'
    })
    return cafe
  })
}

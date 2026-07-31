import {
  addTabPaymentRequestSchema,
  createTabRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import { addTabPayment, createTab, getTabDetail, getTabs } from './repository.js'
import { broadcastTabsChanged, sendBadRequest, sendMutation } from './route-helpers.js'

type TabRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

function entityId(value: unknown) {
  return typeof value === 'object' && value && 'id' in value && typeof value.id === 'string'
    ? value.id
    : null
}

export async function registerTabRoutes(
  app: FastifyInstance,
  options: TabRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/tabs', { preHandler: requireCafeContext }, async (request) => {
    return getTabs(options.database.pool, request.cafe!)
  })

  app.post('/admin/tabs', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const parsed = createTabRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid tab account payload.')

    const result = sendMutation(
      reply,
      await createTab(options.database.pool, request.cafe!, parsed.data)
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'tab.created',
        entityId: entityId(result.tab),
        entityType: 'tab_account',
        summary: 'Tab account created.'
      })
      invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
      broadcastTabsChanged(reply, 'tab_created', {
        cafeId: request.cafe!.cafeId,
        liveHub: options.liveHub
      })
    }

    return result
  })

  app.get('/admin/tabs/:tabId', { preHandler: requireCafeContext }, async (request, reply) => {
    const params = request.params as { tabId: string }
    const detail = await getTabDetail(options.database.pool, request.cafe!, params.tabId)

    if (!detail) {
      return reply.status(404).send({
        error: {
          code: 'not_found',
          message: 'Tab account not found.',
          requestId: request.id
        }
      })
    }

    return detail
  })

  app.post('/admin/tabs/:tabId/payments', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { tabId: string }
    const parsed = addTabPaymentRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid tab payment payload.')

    const result = sendMutation(
      reply,
      await addTabPayment(options.database.pool, request.cafe!, {
        tabId: params.tabId,
        amountCents: parsed.data.amountCents
      })
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'tab.payment_recorded',
        entityId: params.tabId,
        entityType: 'tab_account',
        metadata: {
          amountCents: parsed.data.amountCents
        },
        summary: 'Tab payment recorded.'
      })
      invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
      broadcastTabsChanged(reply, 'tab_payment_added', {
        cafeId: request.cafe!.cafeId,
        liveHub: options.liveHub
      })
    }

    return result
  })
}

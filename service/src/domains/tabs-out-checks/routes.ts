import {
  addTabPaymentRequestSchema,
  createTabRequestSchema,
  transferToTabRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { invalidateAdminOverviewCache } from '../admin-live/repository.js'
import {
  addTabPayment,
  closeOutCheck,
  createTab,
  getOutCheckReceipt,
  getTabDetail,
  getTabs,
  transferOutCheckToTab,
  transferTableSessionToTab
} from './repository.js'

type TabsOutChecksRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

function sendMutation(reply: FastifyReply, result: any) {
  if (!result.ok) {
    return reply.status(result.status).send({
      error: {
        code: result.code,
        message: result.message,
        requestId: reply.request.id
      }
    })
  }

  return result
}

function sendBadRequest(reply: FastifyReply, message: string) {
  return reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export async function registerTabsOutChecksRoutes(
  app: FastifyInstance,
  options: TabsOutChecksRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)

  app.get('/admin/tabs', { preHandler: requireAdmin }, async () => {
    return getTabs(options.database.pool)
  })

  app.post('/admin/tabs', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createTabRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid tab account payload.')

    const result = sendMutation(reply, await createTab(options.database.pool, parsed.data))

    if (result?.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('tab_created')
    }

    return result
  })

  app.get('/admin/tabs/:tabId', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { tabId: string }
    const detail = await getTabDetail(options.database.pool, params.tabId)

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

  app.post('/admin/tabs/:tabId/payments', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { tabId: string }
    const parsed = addTabPaymentRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid tab payment payload.')

    const result = sendMutation(
      reply,
      await addTabPayment(options.database.pool, {
        tabId: params.tabId,
        amountCents: parsed.data.amountCents
      })
    )

    if (result?.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('tab_payment_added')
    }

    return result
  })

  app.post(
    '/admin/tables/:tableId/session/:sessionId/transfer-to-tab',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const params = request.params as { sessionId: string; tableId: string }
      const parsed = transferToTabRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid tab transfer payload.')

      const result = sendMutation(
        reply,
        await transferTableSessionToTab(
          options.database.pool,
          {
            tableId: params.tableId,
            sessionId: params.sessionId,
            tabAccountId: parsed.data.tabAccountId
          },
          request.id
        )
      )

      if (result?.ok) {
        invalidateAdminOverviewCache()
        options.liveHub.broadcastAdminOverviewChanged('table_session_transferred_to_tab')
        options.liveHub.broadcastTableSessionChanged({
          tableId: params.tableId,
          sessionId: params.sessionId
        })
      }

      return result
    }
  )

  app.get('/admin/out-checks/:outCheckId/receipt', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { outCheckId: string }
    return sendMutation(reply, await getOutCheckReceipt(options.database.pool, params))
  })

  app.post('/admin/out-checks/:outCheckId/close', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { outCheckId: string }
    const startedAt = performance.now()
    const result = sendMutation(
      reply,
      await closeOutCheck(options.database.pool, params, request.id)
    )

    request.log.debug(
      {
        elapsedMs: Math.round(performance.now() - startedAt),
        ok: Boolean(result?.ok),
        requestId: request.id,
        route: '/admin/out-checks/:outCheckId/close',
        stage: 'repository'
      },
      'admin mutation timing'
    )

    if (result?.ok) {
      const broadcastStartedAt = performance.now()

      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('out_check_closed')

      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - broadcastStartedAt),
          requestId: request.id,
          route: '/admin/out-checks/:outCheckId/close',
          stage: 'broadcast'
        },
        'admin mutation timing'
      )
    }

    return result
  })

  app.post('/admin/out-checks/:outCheckId/transfer-to-tab', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { outCheckId: string }
    const parsed = transferToTabRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid tab transfer payload.')

    const result = sendMutation(
      reply,
      await transferOutCheckToTab(
        options.database.pool,
        {
          outCheckId: params.outCheckId,
          tabAccountId: parsed.data.tabAccountId
        },
        request.id
      )
    )

    if (result?.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('out_check_transferred_to_tab')
    }

    return result
  })
}

import type { FastifyInstance, FastifyReply } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { createRequireAdmin } from '../../infra/http/admin-auth.js'
import type { LiveHub } from '../../live/hub.js'
import {
  clearTableSession,
  createAdminOrder,
  getAdminOverview,
  invalidateAdminOverviewCache,
  updateOrderItem,
  updateOrderStatus
} from './repository.js'

type AdminLiveRoutesOptions = {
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

export async function registerAdminLiveRoutes(
  app: FastifyInstance,
  options: AdminLiveRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)

  app.get('/admin/overview', { preHandler: requireAdmin }, async (request) => {
    return getAdminOverview(options.database.pool, request.id)
  })

  app.post('/admin/orders', { preHandler: requireAdmin }, async (request, reply) => {
    const startedAt = performance.now()
    const result = sendMutation(
      reply,
      await createAdminOrder(options.database.pool, request.body, request.id)
    )

    request.log.debug(
      {
        elapsedMs: Math.round(performance.now() - startedAt),
        ok: Boolean(result?.ok),
        requestId: request.id,
        route: '/admin/orders',
        stage: 'repository'
      },
      'admin mutation timing'
    )

    if (result?.ok) {
      const broadcastStartedAt = performance.now()

      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('admin_order_created')

      if (typeof result.revalidateTableId === 'string') {
        options.liveHub.broadcastTableOrdersChanged({
          tableId: result.revalidateTableId,
          sessionId: null
        })
      }

      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - broadcastStartedAt),
          requestId: request.id,
          route: '/admin/orders',
          stage: 'broadcast'
        },
        'admin mutation timing'
      )
    }

    return result
  })

  app.patch('/admin/tables/:tableId/orders/:orderId', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { orderId: string; tableId: string }
    const body = request.body as { status?: string }
    const status = body.status

    if (!status || !['placed', 'preparing', 'served', 'cancelled'].includes(status)) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid order status.',
          requestId: request.id
        }
      })
    }

    const result = sendMutation(
      reply,
      await updateOrderStatus(options.database.pool, {
        tableId: params.tableId,
        orderId: params.orderId,
        nextStatus: status
      })
    )

    if (result?.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('order_status_updated')
      options.liveHub.broadcastTableOrdersChanged({
        tableId: params.tableId,
        sessionId: null
      })
    }

    return result
  })

  app.patch('/admin/orders/:orderId/items/:itemId', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { itemId: string; orderId: string }
    const body = request.body as { action?: 'decrement' | 'remove' }

    if (body.action !== 'decrement' && body.action !== 'remove') {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid item action.',
          requestId: request.id
        }
      })
    }

    const result = sendMutation(
      reply,
      await updateOrderItem(options.database.pool, {
        orderId: params.orderId,
        itemId: params.itemId,
        action: body.action
      }, request.id)
    )

    if (result?.ok) {
      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('order_item_updated')

      if (typeof result.tableId === 'string') {
        options.liveHub.broadcastTableOrdersChanged({
          tableId: result.tableId,
          sessionId: null
        })
      }
    }

    return result
  })

  app.delete('/admin/tables/:tableId/session', { preHandler: requireAdmin }, async (request, reply) => {
    const params = request.params as { tableId: string }
    const body = request.body as { sessionId?: string }

    if (!body.sessionId) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Missing session id.',
          requestId: request.id
        }
      })
    }

    const startedAt = performance.now()
    const result = sendMutation(
      reply,
      await clearTableSession(options.database.pool, {
        tableId: params.tableId,
        sessionId: body.sessionId
      }, request.id)
    )

    request.log.debug(
      {
        elapsedMs: Math.round(performance.now() - startedAt),
        ok: Boolean(result?.ok),
        requestId: request.id,
        route: '/admin/tables/:tableId/session',
        stage: 'repository'
      },
      'admin mutation timing'
    )

    if (result?.ok) {
      const broadcastStartedAt = performance.now()

      invalidateAdminOverviewCache()
      options.liveHub.broadcastAdminOverviewChanged('table_session_cleared')
      options.liveHub.broadcastTableSessionChanged({
        tableId: params.tableId,
        sessionId: body.sessionId
      })

      request.log.debug(
        {
          elapsedMs: Math.round(performance.now() - broadcastStartedAt),
          requestId: request.id,
          route: '/admin/tables/:tableId/session',
          stage: 'broadcast'
        },
        'admin mutation timing'
      )
    }

    return result
  })
}

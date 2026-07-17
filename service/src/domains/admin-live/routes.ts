import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { verifyAdminAccessToken } from '../auth/repository.js'
import {
  clearTableSession,
  createAdminOrder,
  getAdminOverview,
  updateOrderItem,
  updateOrderStatus
} from './repository.js'

type AdminLiveRoutesOptions = {
  database: Database
}

async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
  database: Database
): Promise<boolean> {
  const authorization = request.headers.authorization ?? ''
  const [scheme, token] = authorization.split(' ')

  if (scheme !== 'Bearer' || !token) {
    reply.status(401).send({
      error: {
        code: 'unauthorized',
        message: 'Admin session is required.',
        requestId: request.id
      }
    })
    return false
  }

  const auth = await verifyAdminAccessToken(database.pool, token)

  if (!auth) {
    reply.status(401).send({
      error: {
        code: 'unauthorized',
        message: 'Admin session is invalid or expired.',
        requestId: request.id
      }
    })
    return false
  }

  return true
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
  app.get('/admin/overview', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return getAdminOverview(options.database.pool)
  })

  app.post('/admin/orders', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return sendMutation(reply, await createAdminOrder(options.database.pool, request.body))
  })

  app.patch('/admin/tables/:tableId/orders/:orderId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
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

    return sendMutation(
      reply,
      await updateOrderStatus(options.database.pool, {
        tableId: params.tableId,
        orderId: params.orderId,
        nextStatus: status
      })
    )
  })

  app.patch('/admin/orders/:orderId/items/:itemId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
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

    return sendMutation(
      reply,
      await updateOrderItem(options.database.pool, {
        orderId: params.orderId,
        itemId: params.itemId,
        action: body.action
      })
    )
  })

  app.delete('/admin/tables/:tableId/session', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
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

    return sendMutation(
      reply,
      await clearTableSession(options.database.pool, {
        tableId: params.tableId,
        sessionId: body.sessionId
      })
    )
  })
}

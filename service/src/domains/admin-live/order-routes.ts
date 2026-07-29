import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import {
  assertCafeCanPlaceOrder,
  createRequireCafeMutation
} from '../entitlements/service.js'
import {
  createAdminOrder,
  invalidateAdminOverviewCache,
  updateOrderItem,
  updateOrderStatus
} from './repository.js'
import { badRequest, sendMutation } from './route-helpers.js'

type AdminOrderRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerAdminOrderRoutes(
  app: FastifyInstance,
  options: AdminOrderRoutesOptions
) {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.post('/admin/orders', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const startedAt = performance.now()
    const limitMessage = await assertCafeCanPlaceOrder(options.database.pool, request.cafe!)

    if (limitMessage) {
      return reply.status(403).send({
        error: {
          code: 'forbidden',
          message: limitMessage,
          requestId: request.id
        }
      })
    }

    const result = sendMutation(
      reply,
      await createAdminOrder(options.database.pool, request.cafe!, request.body, request.id)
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
      invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
      options.liveHub.broadcastAdminOverviewChanged({
        cafeId: request.cafe!.cafeId,
        reason: 'admin_order_created'
      })

      if (typeof result.revalidateTableId === 'string') {
        options.liveHub.broadcastTableOrdersChanged({
          cafeId: request.cafe!.cafeId,
          tableId: result.revalidateTableId,
          sessionId: null
        })
      }
    }

    return result
  })

  app.patch(
    '/admin/tables/:tableId/orders/:orderId',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { orderId: string; tableId: string }
      const body = request.body as { status?: string }
      const status = body.status

      if (!status || !['placed', 'preparing', 'served', 'cancelled'].includes(status)) {
        return badRequest(reply, 'Invalid order status.')
      }

      const result = sendMutation(
        reply,
        await updateOrderStatus(options.database.pool, request.cafe!, {
          tableId: params.tableId,
          orderId: params.orderId,
          nextStatus: status
        })
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        options.liveHub.broadcastAdminOverviewChanged({
          cafeId: request.cafe!.cafeId,
          reason: 'order_status_updated'
        })
        options.liveHub.broadcastTableOrdersChanged({
          cafeId: request.cafe!.cafeId,
          tableId: params.tableId,
          sessionId: null
        })
      }

      return result
    }
  )

  app.patch(
    '/admin/orders/:orderId/status',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { orderId: string }
      const body = request.body as { status?: string }
      const status = body.status

      if (!status || !['placed', 'preparing', 'served', 'cancelled'].includes(status)) {
        return badRequest(reply, 'Invalid order status.')
      }

      const result = sendMutation(
        reply,
        await updateOrderStatus(options.database.pool, request.cafe!, {
          orderId: params.orderId,
          nextStatus: status
        })
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        options.liveHub.broadcastAdminOverviewChanged({
          cafeId: request.cafe!.cafeId,
          reason: 'order_status_updated'
        })

        if (typeof result.tableId === 'string') {
          options.liveHub.broadcastTableOrdersChanged({
            cafeId: request.cafe!.cafeId,
            tableId: result.tableId,
            sessionId: null
          })
        }
      }

      return result
    }
  )

  app.patch(
    '/admin/orders/:orderId/items/:itemId',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { itemId: string; orderId: string }
      const body = request.body as { action?: 'decrement' | 'remove' }

      if (body.action !== 'decrement' && body.action !== 'remove') {
        return badRequest(reply, 'Invalid item action.')
      }

      const result = sendMutation(
        reply,
        await updateOrderItem(
          options.database.pool,
          request.cafe!,
          {
            orderId: params.orderId,
            itemId: params.itemId,
            action: body.action
          },
          request.id
        )
      )

      if (result?.ok) {
        invalidateAdminOverviewCache({ cafeId: request.cafe!.cafeId })
        options.liveHub.broadcastAdminOverviewChanged({
          cafeId: request.cafe!.cafeId,
          reason: 'order_item_updated'
        })

        if (typeof result.tableId === 'string') {
          options.liveHub.broadcastTableOrdersChanged({
            cafeId: request.cafe!.cafeId,
            tableId: result.tableId,
            sessionId: null
          })
        }
      }

      return result
    }
  )
}

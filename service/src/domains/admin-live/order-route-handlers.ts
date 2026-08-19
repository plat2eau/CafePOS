import type { FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import { assertCafeCanCreateServiceSessionForAdminOrder } from '../entitlements/service.js'
import {
  createAdminOrder,
  invalidateAdminOverviewCache,
  updateOrderItem,
  updateOrderStatus
} from './repository.js'
import { badRequest, sendMutation } from './route-helpers.js'

type AdminOrderHandlerOptions = {
  database: Database
  liveHub: LiveHub
}

type OrderStatus = 'placed' | 'preparing' | 'served' | 'cancelled'

const orderStatuses: readonly OrderStatus[] = ['placed', 'preparing', 'served', 'cancelled']

function isOrderStatus(status: unknown): status is OrderStatus {
  return typeof status === 'string' && orderStatuses.includes(status as OrderStatus)
}

export function createAdminOrderHandler(options: AdminOrderHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const startedAt = performance.now()
    const limitMessage = await assertCafeCanCreateServiceSessionForAdminOrder(
      options.database.pool,
      request.cafe!,
      request.body
    )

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
      await writeAdminAuditEvent(options.database, request, {
        action: 'order.created_by_admin',
        entityType: 'order',
        metadata: {
          orderType: (request.body as { orderType?: unknown }).orderType,
          outCheckId: result.outCheckId,
          tableId: result.revalidateTableId
        },
        summary: 'Admin created an order.'
      })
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
  }
}

export function createTableOrderStatusHandler(options: AdminOrderHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { orderId: string; tableId: string }
    const body = request.body as { status?: string }
    const status = body.status

    if (!isOrderStatus(status)) {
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
      await writeAdminAuditEvent(options.database, request, {
        action: 'order.status_updated',
        entityId: params.orderId,
        entityType: 'order',
        metadata: {
          nextStatus: status,
          tableId: params.tableId
        },
        summary: `Order status changed to ${status}.`
      })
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
}

export function createOrderStatusHandler(options: AdminOrderHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { orderId: string }
    const body = request.body as { status?: string }
    const status = body.status

    if (!isOrderStatus(status)) {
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
      await writeAdminAuditEvent(options.database, request, {
        action: 'order.status_updated',
        entityId: params.orderId,
        entityType: 'order',
        metadata: {
          nextStatus: status,
          tableId: result.tableId
        },
        summary: `Order status changed to ${status}.`
      })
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
}

export function createOrderItemHandler(options: AdminOrderHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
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
      await writeAdminAuditEvent(options.database, request, {
        action: 'order.item_updated',
        entityId: params.orderId,
        entityType: 'order',
        metadata: {
          itemAction: body.action,
          itemId: params.itemId,
          tableId: result.tableId
        },
        summary: body.action === 'remove' ? 'Order item removed.' : 'Order item quantity updated.'
      })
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
}

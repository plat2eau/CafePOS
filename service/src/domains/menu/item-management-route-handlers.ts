import {
  menuItemAvailabilityRequestSchema,
  menuItemOrderRequestSchema,
  menuItemRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import {
  assertCafeCanActivateMenuItem,
  assertCafeCanCreateMenuItem
} from '../entitlements/service.js'
import {
  createMenuItem,
  updateMenuItem,
  updateMenuItemAvailability,
  updateMenuItemOrder
} from './item-management-repository.js'

type ItemManagementHandlerOptions = {
  database: Database
}

export function sendBadRequest(reply: FastifyReply, message: string) {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export function sendNotFound(reply: FastifyReply, message: string) {
  reply.status(404).send({
    error: {
      code: 'not_found',
      message,
      requestId: reply.request.id
    }
  })
}

function forbidden(reply: FastifyReply, message: string) {
  return reply.status(403).send({
    error: {
      code: 'forbidden',
      message,
      requestId: reply.request.id
    }
  })
}

export function createMenuItemHandler(options: ItemManagementHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = menuItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item payload.')
    if (parsed.data.isAvailable) {
      const limitMessage = await assertCafeCanCreateMenuItem(options.database.pool, request.cafe!)

      if (limitMessage) return forbidden(reply, limitMessage)
    }

    const result = await createMenuItem(options.database.pool, request.cafe!, parsed.data)

    if (!result) return sendNotFound(reply, 'Menu category was not found.')

    await writeAdminAuditEvent(options.database, request, {
      action: 'menu_item.created',
      entityId: result.item.id,
      entityType: 'menu_item',
      metadata: {
        categoryId: result.item.categoryId,
        isAvailable: result.item.isAvailable,
        priceCents: result.item.priceCents
      },
      summary: `Menu item "${result.item.name}" created.`
    })
    return result
  }
}

export function createMenuItemOrderHandler(options: ItemManagementHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = menuItemOrderRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item order payload.')

    const result = await updateMenuItemOrder(options.database.pool, request.cafe!, parsed.data)

    if (!result) return sendNotFound(reply, 'Menu item or category was not found.')

    await writeAdminAuditEvent(options.database, request, {
      action: 'menu_item.order_updated',
      entityType: 'menu_item',
      metadata: {
        itemCount: parsed.data.itemIds.length,
        movedItemId: parsed.data.newCategory?.itemId ?? null,
        newCategoryId: parsed.data.newCategory?.categoryId ?? null
      },
      summary: 'Menu item order updated.'
    })
    return result
  }
}

export function createMenuItemUpdateHandler(options: ItemManagementHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { itemId: string }
    const parsed = menuItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item payload.')
    if (parsed.data.isAvailable) {
      const limitMessage = await assertCafeCanActivateMenuItem(
        options.database.pool,
        request.cafe!,
        params.itemId
      )

      if (limitMessage) return forbidden(reply, limitMessage)
    }

    const result = await updateMenuItem(
      options.database.pool,
      request.cafe!,
      params.itemId,
      parsed.data
    )

    if (!result) return sendNotFound(reply, 'Menu item or category was not found.')

    await writeAdminAuditEvent(options.database, request, {
      action: 'menu_item.updated',
      entityId: params.itemId,
      entityType: 'menu_item',
      metadata: {
        categoryId: result.item.categoryId,
        isAvailable: result.item.isAvailable,
        priceCents: result.item.priceCents
      },
      summary: `Menu item "${result.item.name}" updated.`
    })
    return result
  }
}

export function createMenuItemAvailabilityHandler(options: ItemManagementHandlerOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { itemId: string }
    const parsed = menuItemAvailabilityRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item availability payload.')
    if (parsed.data.isAvailable) {
      const limitMessage = await assertCafeCanActivateMenuItem(
        options.database.pool,
        request.cafe!,
        params.itemId
      )

      if (limitMessage) return forbidden(reply, limitMessage)
    }

    const result = await updateMenuItemAvailability(
      options.database.pool,
      request.cafe!,
      params.itemId,
      parsed.data
    )

    if (!result) return sendNotFound(reply, 'Menu item was not found.')

    await writeAdminAuditEvent(options.database, request, {
      action: 'menu_item.availability_updated',
      entityId: params.itemId,
      entityType: 'menu_item',
      metadata: {
        isAvailable: result.item.isAvailable
      },
      summary: `Menu item "${result.item.name}" availability updated.`
    })
    return result
  }
}

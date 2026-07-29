import {
  menuItemAvailabilityRequestSchema,
  menuItemOrderRequestSchema,
  menuItemRequestSchema
} from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import {
  assertCafeCanActivateMenuItem,
  assertCafeCanCreateMenuItem,
  createRequireCafeMutation
} from '../entitlements/service.js'
import {
  createMenuItem,
  getAdminMenuItems,
  updateMenuItem,
  updateMenuItemAvailability,
  updateMenuItemOrder
} from './item-management-repository.js'

type ItemManagementRoutesOptions = {
  database: Database
}

function sendBadRequest(reply: FastifyReply, message: string) {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

function sendNotFound(reply: FastifyReply, message: string) {
  reply.status(404).send({
    error: {
      code: 'not_found',
      message,
      requestId: reply.request.id
    }
  })
}

export async function registerItemManagementRoutes(
  app: FastifyInstance,
  options: ItemManagementRoutesOptions
): Promise<void> {
  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/menu/items', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getAdminMenuItems(options.database.pool, request.cafe!)
  })

  app.post('/admin/menu/items', { preHandler: [requireOwnerOrAdmin, requireCafeMutation] }, async (request, reply) => {
    const parsed = menuItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item payload.')
    if (parsed.data.isAvailable) {
      const limitMessage = await assertCafeCanCreateMenuItem(options.database.pool, request.cafe!)

      if (limitMessage) {
        return reply.status(403).send({
          error: {
            code: 'forbidden',
            message: limitMessage,
            requestId: request.id
          }
        })
      }
    }

    const result = await createMenuItem(options.database.pool, request.cafe!, parsed.data)

    return result ?? sendNotFound(reply, 'Menu category was not found.')
  })

  app.patch(
    '/admin/menu/items/order',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const parsed = menuItemOrderRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item order payload.')

      const result = await updateMenuItemOrder(
        options.database.pool,
        request.cafe!,
        parsed.data
      )

      return result ?? sendNotFound(reply, 'Menu item or category was not found.')
    }
  )

  app.patch('/admin/menu/items/:itemId', { preHandler: [requireOwnerOrAdmin, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { itemId: string }
    const parsed = menuItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item payload.')
    if (parsed.data.isAvailable) {
      const limitMessage = await assertCafeCanActivateMenuItem(
        options.database.pool,
        request.cafe!,
        params.itemId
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
    }

    const result = await updateMenuItem(
      options.database.pool,
      request.cafe!,
      params.itemId,
      parsed.data
    )

    return result ?? sendNotFound(reply, 'Menu item or category was not found.')
  })

  app.patch(
    '/admin/menu/items/:itemId/availability',
      { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    async (request, reply) => {
      const params = request.params as { itemId: string }
      const parsed = menuItemAvailabilityRequestSchema.safeParse(request.body)

      if (!parsed.success) return sendBadRequest(reply, 'Invalid menu item availability payload.')
      if (parsed.data.isAvailable) {
        const limitMessage = await assertCafeCanActivateMenuItem(
          options.database.pool,
          request.cafe!,
          params.itemId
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
      }

      const result = await updateMenuItemAvailability(
        options.database.pool,
        request.cafe!,
        params.itemId,
        parsed.data
      )

      return result ?? sendNotFound(reply, 'Menu item was not found.')
    }
  )
}

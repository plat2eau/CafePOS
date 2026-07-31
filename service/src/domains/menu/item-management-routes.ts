import type { FastifyInstance } from 'fastify'

import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  createMenuItemAvailabilityHandler,
  createMenuItemHandler,
  createMenuItemOrderHandler,
  createMenuItemUpdateHandler
} from './item-management-route-handlers.js'
import { getAdminMenuItems } from './item-management-repository.js'

type ItemManagementRoutesOptions = {
  database: Database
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

  app.post(
    '/admin/menu/items',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    createMenuItemHandler(options)
  )

  app.patch(
    '/admin/menu/items/order',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    createMenuItemOrderHandler(options)
  )

  app.patch(
    '/admin/menu/items/:itemId',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    createMenuItemUpdateHandler(options)
  )

  app.patch(
    '/admin/menu/items/:itemId/availability',
    { preHandler: [requireOwnerOrAdmin, requireCafeMutation] },
    createMenuItemAvailabilityHandler(options)
  )
}

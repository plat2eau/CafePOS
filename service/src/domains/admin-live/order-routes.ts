import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import {
  createAdminOrderHandler,
  createOrderItemHandler,
  createOrderStatusHandler,
  createTableOrderStatusHandler
} from './order-route-handlers.js'
import { createRequireCafeMutation } from '../entitlements/service.js'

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

  app.post('/admin/orders', {
    preHandler: [requireCafeContext, requireCafeMutation]
  }, createAdminOrderHandler(options))

  app.patch(
    '/admin/tables/:tableId/orders/:orderId',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    createTableOrderStatusHandler(options)
  )

  app.patch(
    '/admin/orders/:orderId/status',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    createOrderStatusHandler(options)
  )

  app.patch(
    '/admin/orders/:orderId/items/:itemId',
    { preHandler: [requireCafeContext, requireCafeMutation] },
    createOrderItemHandler(options)
  )
}

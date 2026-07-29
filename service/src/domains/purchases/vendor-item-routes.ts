import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  createPurchaseItem,
  createVendor,
  getPurchaseItems,
  getVendors,
  updatePurchaseItemStatus,
  updateVendorStatus
} from './repository.js'
import { sendBadRequest, sendMutation } from './route-helpers.js'
import {
  purchaseItemRequestSchema,
  statusRequestSchema,
  vendorRequestSchema
} from './schemas.js'

type VendorItemRoutesOptions = {
  database: Database
}

export async function registerVendorItemRoutes(
  app: FastifyInstance,
  options: VendorItemRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/vendors', { preHandler: requireCafeContext }, async (request) => {
    return getVendors(options.database.pool, request.cafe!)
  })

  app.post('/admin/vendors', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const parsed = vendorRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid vendor payload.')

    return sendMutation(reply, await createVendor(options.database.pool, request.cafe!, parsed.data))
  })

  app.patch('/admin/vendors/:vendorId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { vendorId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid vendor status payload.')

    return sendMutation(
      reply,
      await updateVendorStatus(options.database.pool, request.cafe!, {
        vendorId: params.vendorId,
        isActive: parsed.data.isActive
      })
    )
  })

  app.get('/admin/purchase-items', { preHandler: requireCafeContext }, async (request) => {
    return getPurchaseItems(options.database.pool, request.cafe!)
  })

  app.post('/admin/purchase-items', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const parsed = purchaseItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item payload.')

    return sendMutation(
      reply,
      await createPurchaseItem(options.database.pool, request.cafe!, parsed.data)
    )
  })

  app.patch('/admin/purchase-items/:itemId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { itemId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item status payload.')

    return sendMutation(
      reply,
      await updatePurchaseItemStatus(options.database.pool, request.cafe!, {
        itemId: params.itemId,
        isActive: parsed.data.isActive
      })
    )
  })
}

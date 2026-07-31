import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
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

function entityId(value: unknown) {
  return typeof value === 'object' && value && 'id' in value && typeof value.id === 'string'
    ? value.id
    : null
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

    const result = sendMutation(reply, await createVendor(options.database.pool, request.cafe!, parsed.data))

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'vendor.created',
        entityId: entityId(result.vendor),
        entityType: 'vendor',
        summary: 'Vendor created.'
      })
    }
    return result
  })

  app.patch('/admin/vendors/:vendorId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { vendorId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid vendor status payload.')

    const result = sendMutation(
      reply,
      await updateVendorStatus(options.database.pool, request.cafe!, {
        vendorId: params.vendorId,
        isActive: parsed.data.isActive
      })
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'vendor.status_updated',
        entityId: params.vendorId,
        entityType: 'vendor',
        metadata: {
          isActive: parsed.data.isActive
        },
        summary: 'Vendor status updated.'
      })
    }
    return result
  })

  app.get('/admin/purchase-items', { preHandler: requireCafeContext }, async (request) => {
    return getPurchaseItems(options.database.pool, request.cafe!)
  })

  app.post('/admin/purchase-items', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const parsed = purchaseItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item payload.')

    const result = sendMutation(
      reply,
      await createPurchaseItem(options.database.pool, request.cafe!, parsed.data)
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'purchase_item.created',
        entityId: entityId(result.purchaseItem),
        entityType: 'purchase_item',
        summary: 'Purchase item created.'
      })
    }
    return result
  })

  app.patch('/admin/purchase-items/:itemId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { itemId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item status payload.')

    const result = sendMutation(
      reply,
      await updatePurchaseItemStatus(options.database.pool, request.cafe!, {
        itemId: params.itemId,
        isActive: parsed.data.isActive
      })
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'purchase_item.status_updated',
        entityId: params.itemId,
        entityType: 'purchase_item',
        metadata: {
          isActive: parsed.data.isActive
        },
        summary: 'Purchase item status updated.'
      })
    }
    return result
  })
}

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import type { Database } from '../../infra/postgres/pool.js'
import { verifyAdminAccessToken } from '../auth/repository.js'
import {
  createPurchase,
  createPurchaseItem,
  createVendor,
  deletePurchase,
  getPurchaseItems,
  getPurchases,
  getPurchasesData,
  getVendors,
  updatePurchase,
  updatePurchaseItemStatus,
  updateVendorStatus
} from './repository.js'

type PurchasesRoutesOptions = {
  database: Database
}

const vendorRequestSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: z.string().trim().max(80).nullable(),
  address: z.string().trim().max(500).nullable(),
  notes: z.string().trim().max(1000).nullable()
})

const statusRequestSchema = z.object({
  isActive: z.boolean()
})

const purchaseItemRequestSchema = z.object({
  name: z.string().trim().min(1).max(160)
})

const purchasePayloadSchema = z.object({
  purchase: z.object({
    vendor_id: z.string().uuid(),
    purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    invoice_number: z.string().max(120).nullable(),
    payment_status: z.enum(['unpaid', 'partial', 'paid']),
    payment_method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).nullable(),
    notes: z.string().max(1000).nullable(),
    subtotal_cents: z.number().int().nonnegative(),
    tax_cents: z.number().int().nonnegative(),
    discount_cents: z.number().int().nonnegative(),
    total_cents: z.number().int().nonnegative()
  }),
  lines: z.array(
    z.object({
      purchase_item_id: z.string().uuid(),
      item_name: z.string().min(1).max(160),
      quantity: z.number().positive(),
      unit: z.enum(['kg', 'g', 'litre', 'ml', 'pcs', 'pack', 'box']),
      unit_price_cents: z.number().int().nonnegative(),
      line_total_cents: z.number().int().nonnegative()
    })
  ).min(1)
})

const createPurchaseRequestSchema = z.object({
  createdBy: z.string().uuid(),
  payload: purchasePayloadSchema
})

const updatePurchaseRequestSchema = z.object({
  payload: purchasePayloadSchema
})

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

function sendBadRequest(reply: FastifyReply, message: string) {
  return reply.status(400).send({
    error: {
      code: 'bad_request',
      message,
      requestId: reply.request.id
    }
  })
}

export async function registerPurchasesRoutes(
  app: FastifyInstance,
  options: PurchasesRoutesOptions
): Promise<void> {
  app.get('/admin/vendors', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return getVendors(options.database.pool)
  })

  app.post('/admin/vendors', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const parsed = vendorRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid vendor payload.')

    return sendMutation(reply, await createVendor(options.database.pool, parsed.data))
  })

  app.patch('/admin/vendors/:vendorId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const params = request.params as { vendorId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid vendor status payload.')

    return sendMutation(
      reply,
      await updateVendorStatus(options.database.pool, {
        vendorId: params.vendorId,
        isActive: parsed.data.isActive
      })
    )
  })

  app.get('/admin/purchase-items', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return getPurchaseItems(options.database.pool)
  })

  app.post('/admin/purchase-items', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const parsed = purchaseItemRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item payload.')

    return sendMutation(reply, await createPurchaseItem(options.database.pool, parsed.data))
  })

  app.patch('/admin/purchase-items/:itemId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const params = request.params as { itemId: string }
    const parsed = statusRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase item status payload.')

    return sendMutation(
      reply,
      await updatePurchaseItemStatus(options.database.pool, {
        itemId: params.itemId,
        isActive: parsed.data.isActive
      })
    )
  })

  app.get('/admin/purchases', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const query = request.query as { limit?: string }
    const limit = query.limit ? Number(query.limit) : undefined

    return getPurchases(options.database.pool, Number.isInteger(limit) ? limit : undefined)
  })

  app.get('/admin/purchases-data', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return getPurchasesData(options.database.pool)
  })

  app.post('/admin/purchases', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const parsed = createPurchaseRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase payload.')

    return sendMutation(reply, await createPurchase(options.database.pool, parsed.data))
  })

  app.patch('/admin/purchases/:purchaseId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const params = request.params as { purchaseId: string }
    const parsed = updatePurchaseRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase payload.')

    return sendMutation(
      reply,
      await updatePurchase(options.database.pool, {
        purchaseId: params.purchaseId,
        payload: parsed.data.payload
      })
    )
  })

  app.delete('/admin/purchases/:purchaseId', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const params = request.params as { purchaseId: string }
    return sendMutation(reply, await deletePurchase(options.database.pool, params))
  })
}

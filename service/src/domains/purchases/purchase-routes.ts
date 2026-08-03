import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import { createRequireCafeMutation } from '../entitlements/service.js'
import {
  createPurchase,
  deletePurchase,
  updatePurchase
} from './repository.js'
import { getPurchases, getPurchasesData } from './purchase-read-repository.js'
import { sendBadRequest, sendMutation } from './route-helpers.js'
import {
  createPurchaseRequestSchema,
  updatePurchaseRequestSchema
} from './schemas.js'

type PurchaseRoutesOptions = {
  database: Database
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : null
}

function integerQueryValue(value: string | undefined) {
  if (!value) return undefined

  const parsed = Number(value)

  return Number.isInteger(parsed) ? parsed : undefined
}

export async function registerPurchaseWorkflowRoutes(
  app: FastifyInstance,
  options: PurchaseRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireCafeMutation = createRequireCafeMutation(options.database)

  app.get('/admin/purchases', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as { limit?: string }

    return getPurchases(
      options.database.pool,
      request.cafe!,
      integerQueryValue(query.limit)
    )
  })

  app.get('/admin/purchases-data', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as { page?: string; pageSize?: string }

    return getPurchasesData(options.database.pool, request.cafe!, {
      page: integerQueryValue(query.page),
      pageSize: integerQueryValue(query.pageSize)
    })
  })

  app.post('/admin/purchases', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const parsed = createPurchaseRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase payload.')

    const result = sendMutation(
      reply,
      await createPurchase(options.database.pool, request.cafe!, {
        ...parsed.data,
        createdBy: request.admin?.userId ?? ''
      })
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'purchase.created',
        entityId: stringValue(result.purchaseId),
        entityType: 'purchase',
        summary: 'Purchase recorded.'
      })
    }
    return result
  })

  app.patch('/admin/purchases/:purchaseId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { purchaseId: string }
    const parsed = updatePurchaseRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply, 'Invalid purchase payload.')

    const result = sendMutation(
      reply,
      await updatePurchase(options.database.pool, request.cafe!, {
        purchaseId: params.purchaseId,
        payload: parsed.data.payload
      })
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'purchase.updated',
        entityId: params.purchaseId,
        entityType: 'purchase',
        summary: 'Purchase updated.'
      })
    }
    return result
  })

  app.delete('/admin/purchases/:purchaseId', { preHandler: [requireCafeContext, requireCafeMutation] }, async (request, reply) => {
    const params = request.params as { purchaseId: string }
    const result = sendMutation(
      reply,
      await deletePurchase(options.database.pool, request.cafe!, params)
    )

    if (result?.ok) {
      await writeAdminAuditEvent(options.database, request, {
        action: 'purchase.deleted',
        entityId: params.purchaseId,
        entityType: 'purchase',
        summary: 'Purchase removed.'
      })
    }
    return result
  })
}

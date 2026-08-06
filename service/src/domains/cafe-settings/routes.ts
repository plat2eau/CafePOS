import { updateCafeSettingsRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwner, createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeAdminAuditEvent } from '../audit-log/route-helpers.js'
import { clearCafeAuthCache } from '../auth/repository.js'
import { getCafeAccount, getCafeSettings, updateCafeSettings } from './repository.js'

type CafeSettingsRoutesOptions = {
  database: Database
}

function sendBadRequest(reply: FastifyReply) {
  reply.status(400).send({
    error: {
      code: 'bad_request',
      message: 'Invalid cafe settings payload.',
      requestId: reply.request.id
    }
  })
}

export async function registerCafeSettingsRoutes(
  app: FastifyInstance,
  options: CafeSettingsRoutesOptions
): Promise<void> {
  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)
  const requireOwner = createRequireOwner(options.database)

  app.get('/admin/cafe-settings', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getCafeSettings(options.database.pool, request.cafe!)
  })

  app.get('/admin/cafe-account', { preHandler: requireOwner }, async (request) => {
    return getCafeAccount(options.database.pool, request.cafe!)
  })

  app.patch('/admin/cafe-settings', { preHandler: requireOwnerOrAdmin }, async (request, reply) => {
    const parsed = updateCafeSettingsRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply)

    let result

    if (request.cafe!.role === 'owner') {
      result = await updateCafeSettings(options.database.pool, request.cafe!, parsed.data)
    } else {
      const current = (await getCafeSettings(options.database.pool, request.cafe!)).settings

      result = await updateCafeSettings(options.database.pool, request.cafe!, {
        ...parsed.data,
        receiptFooter: current.receiptFooter,
        receiptHeader: current.receiptHeader,
        serviceChargePercentage: current.serviceChargePercentage,
        taxPercentage: current.taxPercentage,
        taxRegistrationLabel: current.taxRegistrationLabel,
        taxRegistrationNumber: current.taxRegistrationNumber,
        upiId: current.upiId
      })
    }

    await writeAdminAuditEvent(options.database, request, {
      action: 'cafe_settings.updated',
      entityId: request.cafe!.cafeId,
      entityType: 'cafe_settings',
      metadata: {
        role: request.cafe!.role,
        timezone: result.settings.timezone
      },
      summary: 'Cafe settings updated.'
    })
    clearCafeAuthCache(request.cafe!.cafeId)
    return result
  })
}

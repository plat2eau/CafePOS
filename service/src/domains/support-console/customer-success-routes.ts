import type { FastifyInstance } from 'fastify'

import type { ServiceConfig } from '../../infra/config/env.js'
import type { Database } from '../../infra/postgres/pool.js'
import { writeSupportAuditEvent } from '../audit-log/route-helpers.js'
import {
  createRequireSupportKey,
  error,
  updateCustomerSuccessSchema
} from './route-helpers.js'
import { getSupportCafe } from './repository.js'
import { updateSupportCustomerSuccess } from './customer-success-repository.js'

type CustomerSuccessRoutesOptions = {
  config: Pick<ServiceConfig, 'SUPPORT_CONSOLE_KEY'>
  database: Database
}

export async function registerCustomerSuccessRoutes(
  app: FastifyInstance,
  options: CustomerSuccessRoutesOptions
): Promise<void> {
  const requireSupportKey = createRequireSupportKey(options.config)

  app.patch(
    '/support/cafes/:cafeId/customer-success',
    { preHandler: requireSupportKey },
    async (request, reply) => {
      const params = request.params as { cafeId?: string }
      const cafeId = String(params.cafeId ?? '')
      const parsed = updateCustomerSuccessSchema.safeParse(request.body)

      if (!parsed.success) {
        return error(reply, 400, 'bad_request', 'Invalid customer success payload.')
      }

      const customerSuccess = await updateSupportCustomerSuccess(
        options.database.pool,
        cafeId,
        parsed.data
      )

      if (!customerSuccess) return error(reply, 404, 'not_found', 'Cafe was not found.')

      const cafe = await getSupportCafe(options.database.pool, cafeId)

      await writeSupportAuditEvent(options.database, request, {
        action: 'support.customer_success_updated',
        cafeId,
        entityId: cafeId,
        entityType: 'support_customer_success',
        metadata: parsed.data,
        summary: 'Support updated customer success status.'
      })
      return cafe
    }
  )
}

import { updateCafeSettingsRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance, FastifyReply } from 'fastify'

import { createRequireOwnerOrAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { getCafeSettings, updateCafeSettings } from './repository.js'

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

  app.get('/admin/cafe-settings', { preHandler: requireOwnerOrAdmin }, async (request) => {
    return getCafeSettings(options.database.pool, request.cafe!)
  })

  app.patch('/admin/cafe-settings', { preHandler: requireOwnerOrAdmin }, async (request, reply) => {
    const parsed = updateCafeSettingsRequestSchema.safeParse(request.body)

    if (!parsed.success) return sendBadRequest(reply)

    return updateCafeSettings(options.database.pool, request.cafe!, parsed.data)
  })
}

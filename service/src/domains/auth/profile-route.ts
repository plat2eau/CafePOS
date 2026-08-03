import { adminProfileUpdateRequestSchema } from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import { createRequireAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { updateAdminProfile } from './repository.js'

type ProfileRouteOptions = {
  database: Database
}

export async function registerAdminProfileRoute(
  app: FastifyInstance,
  options: ProfileRouteOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)

  app.patch('/auth/admin/profile', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = adminProfileUpdateRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: 'bad_request',
          message: 'Invalid profile payload.',
          requestId: request.id
        }
      })
    }

    const result = await updateAdminProfile(options.database.pool, request.admin!.userId, parsed.data)

    if (!result.ok) {
      return reply.status(result.code === 'email_taken' ? 409 : 400).send({
        error: {
          code: result.code === 'email_taken' ? 'conflict' : 'bad_request',
          message: result.message,
          requestId: request.id
        }
      })
    }

    return result
  })
}

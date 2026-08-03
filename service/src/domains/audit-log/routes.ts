import type { FastifyInstance } from 'fastify'

import { createRequireOwner } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { listAuditEvents } from './repository.js'

type AuditLogRoutesOptions = {
  database: Database
}

export async function registerAuditLogRoutes(
  app: FastifyInstance,
  options: AuditLogRoutesOptions
): Promise<void> {
  const requireOwner = createRequireOwner(options.database)

  app.get('/admin/audit-logs', { preHandler: requireOwner }, async (request) => {
    const query = request.query as { cursor?: string; limit?: string }
    const limit = query.limit ? Number(query.limit) : undefined

    return listAuditEvents(options.database.pool, {
      cafeId: request.cafe!.cafeId,
      cursor: query.cursor,
      limit: Number.isInteger(limit) ? limit : undefined
    })
  })
}

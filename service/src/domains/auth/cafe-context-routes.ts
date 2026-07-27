import type { FastifyInstance } from 'fastify'

import {
  createRequireCafeContext,
  createRequireOwner,
  createRequireOwnerOrAdmin
} from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'

type CafeContextRoutesOptions = {
  database: Database
}

export async function registerCafeContextRoutes(
  app: FastifyInstance,
  options: CafeContextRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)
  const requireOwner = createRequireOwner(options.database)
  const requireOwnerOrAdmin = createRequireOwnerOrAdmin(options.database)

  app.get('/auth/admin/cafe-context', { preHandler: requireCafeContext }, async (request) => ({
    ok: true,
    auth: request.admin,
    cafe: request.cafe
  }))

  app.get('/auth/admin/cafe-context/owner', { preHandler: requireOwner }, async () => ({
    ok: true
  }))

  app.get('/auth/admin/cafe-context/owner-admin', { preHandler: requireOwnerOrAdmin }, async () => ({
    ok: true
  }))
}

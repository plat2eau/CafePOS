import type { FastifyInstance } from 'fastify'

import { createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { LiveHub } from '../../live/hub.js'
import { getAdminOverview } from './repository.js'
import { registerAdminOrderRoutes } from './order-routes.js'
import { registerAdminSessionRoutes } from './session-routes.js'

type AdminLiveRoutesOptions = {
  database: Database
  liveHub: LiveHub
}

export async function registerAdminLiveRoutes(
  app: FastifyInstance,
  options: AdminLiveRoutesOptions
): Promise<void> {
  const requireCafeContext = createRequireCafeContext(options.database)

  app.get('/admin/overview', { preHandler: requireCafeContext }, async (request) => {
    return getAdminOverview(options.database.pool, request.cafe!, request.id)
  })

  await registerAdminOrderRoutes(app, options)
  await registerAdminSessionRoutes(app, options)
}

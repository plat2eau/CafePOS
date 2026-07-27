import type { FastifyInstance } from 'fastify'

import { createRequireAdmin, createRequireCafeContext } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import { getAdminDashboard, getSchemaReadinessReport } from './repository.js'

type AdminReportingRoutesOptions = {
  database: Database
}

export async function registerAdminReportingRoutes(
  app: FastifyInstance,
  options: AdminReportingRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)
  const requireCafeContext = createRequireCafeContext(options.database)

  app.get('/admin/dashboard', { preHandler: requireCafeContext }, async (request) => {
    const query = request.query as {
      from?: string
      timezone?: string
      to?: string
    }

    return getAdminDashboard(options.database.pool, request.cafe!, {
      fromTimestamp: query.from,
      toTimestamp: query.to,
      timezone: query.timezone
    })
  })

  app.get('/admin/schema-readiness', { preHandler: requireAdmin }, async () => {
    return getSchemaReadinessReport(options.database.pool)
  })
}

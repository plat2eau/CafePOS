import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { Database } from '../../infra/postgres/pool.js'
import { verifyAdminAccessToken } from '../auth/repository.js'
import { getAdminDashboard, getSchemaReadinessReport } from './repository.js'

type AdminReportingRoutesOptions = {
  database: Database
}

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

export async function registerAdminReportingRoutes(
  app: FastifyInstance,
  options: AdminReportingRoutesOptions
): Promise<void> {
  app.get('/admin/dashboard', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    const query = request.query as {
      from?: string
      timezone?: string
      to?: string
    }

    return getAdminDashboard(options.database.pool, {
      fromTimestamp: query.from,
      toTimestamp: query.to,
      timezone: query.timezone
    })
  })

  app.get('/admin/schema-readiness', async (request, reply) => {
    if (!(await requireAdmin(request, reply, options.database))) return
    return getSchemaReadinessReport(options.database.pool)
  })
}

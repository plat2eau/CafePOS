import type { HealthResponse, ReadinessResponse } from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'

import type { Database } from '../infra/postgres/pool.js'

type HealthRoutesOptions = {
  database: Database
}

export async function registerHealthRoutes(
  app: FastifyInstance,
  options: HealthRoutesOptions
): Promise<void> {
  app.get('/health', async () => ({
    ok: true,
    service: 'cafepos-service',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  }) satisfies HealthResponse)

  app.get('/ready', async (_request, reply) => {
    try {
      await options.database.pool.query('select 1')

      return {
        ok: true,
        database: 'reachable',
        service: 'cafepos-service',
        timestamp: new Date().toISOString()
      } satisfies ReadinessResponse
    } catch (error) {
      _request.log.error({ error }, 'Database readiness check failed')

      const response: ReadinessResponse = {
        ok: false,
        database: 'unreachable',
        service: 'cafepos-service',
        timestamp: new Date().toISOString()
      }

      return reply.status(503).send(response)
    }
  })
}

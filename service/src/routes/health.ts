import type { HealthResponse, ReadinessResponse } from '@cafepos/backend-contract'
import type { FastifyInstance } from 'fastify'
import type { PoolClient } from 'pg'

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

  app.get('/ready', async (request, reply) => {
    const startedAt = performance.now()
    const beforeConnect = performance.now()
    let client: PoolClient | null = null

    try {
      client = await options.database.pool.connect()
      const connectedAt = performance.now()

      await client.query('select 1')
      const queriedAt = performance.now()

      request.log.info(
        {
          connectMs: Math.round(connectedAt - beforeConnect),
          idleConnections: options.database.pool.idleCount,
          queryMs: Math.round(queriedAt - connectedAt),
          totalConnections: options.database.pool.totalCount,
          totalMs: Math.round(queriedAt - startedAt),
          waitingClients: options.database.pool.waitingCount
        },
        'Database readiness timing'
      )

      return {
        ok: true,
        database: 'reachable',
        service: 'cafepos-service',
        timestamp: new Date().toISOString()
      } satisfies ReadinessResponse
    } catch (error) {
      request.log.error({ error }, 'Database readiness check failed')

      const response: ReadinessResponse = {
        ok: false,
        database: 'unreachable',
        service: 'cafepos-service',
        timestamp: new Date().toISOString()
      }

      return reply.status(503).send(response)
    } finally {
      client?.release()
    }
  })
}

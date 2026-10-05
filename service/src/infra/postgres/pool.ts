import pg from 'pg'
import type { FastifyBaseLogger } from 'fastify'

import type { ServiceConfig } from '../config/env.js'

export type Database = {
  pool: pg.Pool
  close(): Promise<void>
}

export function createDatabase(config: ServiceConfig, logger: Pick<FastifyBaseLogger, 'error'>): Database {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    max: 10,
    query_timeout: 30_000,
    statement_timeout: 30_000,
    ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false
  })

  // This listener stays with the client while pg-pool removes its own idle
  // listener on checkout. pg rejects pending queries and marks a disconnected
  // client unqueryable, so release() will discard it instead of reusing it.
  pool.on('connect', (client) => {
    client.on('error', (error: Error & { code?: string }) => {
      logger.error(
        { databaseError: { name: error.name, message: error.message, code: error.code } },
        'Database connection failed'
      )
    })
  })

  // pg removes failed idle clients before emitting this event. Without a
  // listener, EventEmitter throws and terminates the entire service.
  pool.on('error', (error) => {
    // The emitted error includes a client with connection details; log only
    // the diagnostic fields instead of serializing that client.
    logger.error(
      {
        databaseError: {
          name: error.name,
          message: error.message,
          code: (error as Error & { code?: string }).code
        }
      },
      'Idle database connection failed; removed from pool'
    )
  })

  return {
    pool,
    close: () => pool.end()
  }
}

export async function warmDatabasePool(database: Database, connectionCount = 5): Promise<void> {
  await Promise.all(
    Array.from({ length: connectionCount }, async () => {
      const client = await database.pool.connect()

      try {
        await client.query('select 1')
      } finally {
        client.release()
      }
    })
  )
}

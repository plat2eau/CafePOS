import pg from 'pg'

import type { ServiceConfig } from '../config/env.js'

export type Database = {
  pool: pg.Pool
  close(): Promise<void>
}

export function createDatabase(config: ServiceConfig): Database {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    max: 10,
    query_timeout: 30_000,
    statement_timeout: 30_000,
    ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false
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

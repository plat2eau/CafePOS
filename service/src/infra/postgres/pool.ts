import pg from 'pg'

import type { ServiceConfig } from '../config/env.js'

export type Database = {
  pool: pg.Pool
  close(): Promise<void>
}

export function createDatabase(config: ServiceConfig): Database {
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false
  })

  return {
    pool,
    close: () => pool.end()
  }
}

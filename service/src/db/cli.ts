import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import pg from 'pg'

import { loadServiceEnvFile } from '../infra/config/dotenv.js'
import { loadConfig } from '../infra/config/env.js'

type Command = 'migrate' | 'seed' | 'status' | 'tables' | 'reset'

type AppliedMigration = {
  filename: string
  checksum: string
  applied_at: Date
}

const currentFilePath = fileURLToPath(import.meta.url)
const serviceRoot = resolve(dirname(currentFilePath), '../..')
const migrationsDir = resolve(serviceRoot, 'migrations')
const seedsDir = resolve(serviceRoot, 'seeds')

loadServiceEnvFile()

const config = loadConfig()
const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false
})

async function ensureMigrationsTable(client: pg.PoolClient): Promise<void> {
  await client.query(`
    create table if not exists public.service_migrations (
      filename text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )
  `)
}

async function readSqlFiles(directory: string): Promise<Array<{ filename: string; sql: string }>> {
  const entries = await readdir(directory, { withFileTypes: true })
  const sqlFilenames = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort()

  return Promise.all(
    sqlFilenames.map(async (filename) => ({
      filename,
      sql: await readFile(resolve(directory, filename), 'utf8')
    }))
  )
}

function checksum(sql: string): string {
  return createHash('sha256').update(sql).digest('hex')
}

async function getAppliedMigrations(client: pg.PoolClient): Promise<Map<string, AppliedMigration>> {
  const result = await client.query<AppliedMigration>(
    'select filename, checksum, applied_at from public.service_migrations order by filename'
  )

  return new Map(result.rows.map((migration) => [migration.filename, migration]))
}

async function migrate(): Promise<void> {
  const client = await pool.connect()

  try {
    await ensureMigrationsTable(client)
    const applied = await getAppliedMigrations(client)
    const migrations = await readSqlFiles(migrationsDir)

    for (const migration of migrations) {
      const nextChecksum = checksum(migration.sql)
      const current = applied.get(migration.filename)

      if (current) {
        if (current.checksum !== nextChecksum) {
          throw new Error(`Migration checksum changed after apply: ${migration.filename}`)
        }

        console.log(`skip ${migration.filename}`)
        continue
      }

      await client.query('begin')

      try {
        await client.query(migration.sql)
        await client.query(
          'insert into public.service_migrations (filename, checksum) values ($1, $2)',
          [migration.filename, nextChecksum]
        )
        await client.query('commit')
        console.log(`apply ${migration.filename}`)
      } catch (error) {
        await client.query('rollback')
        throw error
      }
    }
  } finally {
    client.release()
  }
}

async function seed(): Promise<void> {
  const client = await pool.connect()

  try {
    const seeds = await readSqlFiles(seedsDir)

    for (const seedFile of seeds) {
      await client.query(seedFile.sql)
      console.log(`seed ${seedFile.filename}`)
    }
  } finally {
    client.release()
  }
}

async function status(): Promise<void> {
  const client = await pool.connect()

  try {
    await ensureMigrationsTable(client)
    const applied = await getAppliedMigrations(client)
    const migrations = await readSqlFiles(migrationsDir)

    for (const migration of migrations) {
      const current = applied.get(migration.filename)
      const state = current ? 'applied' : 'pending'
      console.log(`${state} ${migration.filename}`)
    }
  } finally {
    client.release()
  }
}

async function tables(): Promise<void> {
  const result = await pool.query<{
    table_schema: string
    table_name: string
  }>(`
    select table_schema, table_name
    from information_schema.tables
    where table_schema = 'public'
      and table_type = 'BASE TABLE'
    order by table_name
  `)

  for (const table of result.rows) {
    console.log(`${table.table_schema}.${table.table_name}`)
  }
}

async function reset(): Promise<void> {
  if (process.env.CONFIRM_DB_RESET !== 'cafepos') {
    throw new Error('Refusing to reset database. Set CONFIRM_DB_RESET=cafepos to continue.')
  }

  await pool.query('drop schema if exists public cascade')
  await pool.query('create schema public')
  console.log('reset public schema')
  await migrate()
}

async function main(): Promise<void> {
  const command = process.argv[2] as Command | undefined

  if (!command || !['migrate', 'seed', 'status', 'tables', 'reset'].includes(command)) {
    throw new Error('Usage: tsx src/db/cli.ts <migrate|seed|status|tables|reset>')
  }

  if (command === 'migrate') {
    await migrate()
  } else if (command === 'seed') {
    await seed()
  } else if (command === 'status') {
    await status()
  } else if (command === 'tables') {
    await tables()
  } else {
    await reset()
  }
}

try {
  await main()
} finally {
  await pool.end()
}

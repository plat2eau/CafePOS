import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import pg from 'pg'
import { z } from 'zod'

import {
  adminLoginRequestSchema,
  cafeMembershipRoleSchema,
  type CafeMembershipRole
} from '@cafepos/backend-contract'
import {
  loadMenuTablesConfig,
  validateMenuTablesConfig
} from '../config-sync/menu-tables.js'
import { createAdminUser } from '../domains/auth/repository.js'
import { provisionCafe } from '../domains/provisioning/service.js'
import { expireDueTrials, getTrialEndsAt } from '../domains/subscriptions/trials.js'
import {
  ensureCafeMembershipForAdmin,
  findCafeTenantBySlug
} from '../domains/tenancy/repository.js'
import { loadServiceEnvFile } from '../infra/config/dotenv.js'
import { loadConfig } from '../infra/config/env.js'

type Command =
  | 'migrate'
  | 'seed'
  | 'status'
  | 'tables'
  | 'create-admin'
  | 'provision-cafe'
  | 'expire-trials'
  | 'reset'
  | 'config:validate'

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

async function createAdmin(): Promise<void> {
  const envSchema = z.object({
    ADMIN_CAFE_SLUG: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/),
    ADMIN_DISPLAY_NAME: z.string().trim().max(120).optional(),
    ADMIN_EMAIL: adminLoginRequestSchema.shape.email,
    ADMIN_PASSWORD: adminLoginRequestSchema.shape.password,
    ADMIN_ROLE: cafeMembershipRoleSchema.default('admin')
  })
  const parsed = envSchema.parse(process.env)
  const cafe = await findCafeTenantBySlug(pool, parsed.ADMIN_CAFE_SLUG)

  if (!cafe) {
    throw new Error(`Cafe not found for ADMIN_CAFE_SLUG=${parsed.ADMIN_CAFE_SLUG}`)
  }

  const auth = await createAdminUser(pool, {
    email: parsed.ADMIN_EMAIL,
    password: parsed.ADMIN_PASSWORD,
    displayName: parsed.ADMIN_DISPLAY_NAME?.trim() || null
  })
  await ensureCafeMembershipForAdmin(pool, {
    cafeId: cafe.id,
    role: parsed.ADMIN_ROLE as CafeMembershipRole,
    userId: auth.userId
  })

  console.log(`created admin ${auth.email} (${parsed.ADMIN_ROLE}) for cafe ${cafe.slug}`)
}

async function provisionCafeCommand(): Promise<void> {
  const envSchema = z.object({
    PROVISION_CAFE_ID: z.string().trim().uuid().optional(),
    PROVISION_CAFE_NAME: z.string().trim().min(1).max(160),
    PROVISION_CAFE_SLUG: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/),
    PROVISION_CAFE_STATUS: z.enum(['trialing', 'active', 'past_due', 'disabled']).default('trialing'),
    PROVISION_OWNER_DISPLAY_NAME: z.string().trim().max(120).optional(),
    PROVISION_OWNER_EMAIL: adminLoginRequestSchema.shape.email,
    PROVISION_OWNER_PASSWORD: adminLoginRequestSchema.shape.password.optional(),
    PROVISION_PLAN_CODE: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]([a-z0-9_]*[a-z0-9])?$/)
      .default('trial_starter'),
    PROVISION_ADDRESS: z.string().trim().max(500).optional(),
    PROVISION_PHONE: z.string().trim().max(40).optional(),
    PROVISION_RECEIPT_FOOTER: z.string().trim().max(500).optional(),
    PROVISION_RECEIPT_HEADER: z.string().trim().max(160).optional(),
    PROVISION_TIMEZONE: z.string().trim().min(1).default('Asia/Kolkata'),
    PROVISION_TRIAL_DAYS: z.coerce.number().int().positive().max(365).default(14),
    PROVISION_TRIAL_ENDS_AT: z.string().datetime().optional(),
    PROVISION_UPI_ID: z.string().trim().max(120).optional(),
    PROVISION_NOTES: z.string().trim().max(1000).optional()
  })
  const parsed = envSchema.parse(process.env)
  const config = await loadMenuTablesConfig(serviceRoot)
  const trialEndsAt =
    parsed.PROVISION_TRIAL_ENDS_AT ??
    (parsed.PROVISION_CAFE_STATUS === 'trialing'
      ? getTrialEndsAt(parsed.PROVISION_TRIAL_DAYS)
      : null)
  const summary = await provisionCafe(pool, config, {
    cafe: {
      id: parsed.PROVISION_CAFE_ID ?? null,
      name: parsed.PROVISION_CAFE_NAME,
      slug: parsed.PROVISION_CAFE_SLUG,
      status: parsed.PROVISION_CAFE_STATUS
    },
    owner: {
      displayName: parsed.PROVISION_OWNER_DISPLAY_NAME?.trim() || null,
      email: parsed.PROVISION_OWNER_EMAIL,
      password: parsed.PROVISION_OWNER_PASSWORD ?? null
    },
    settings: {
      address: parsed.PROVISION_ADDRESS?.trim() || null,
      phone: parsed.PROVISION_PHONE?.trim() || null,
      receiptFooter: parsed.PROVISION_RECEIPT_FOOTER?.trim() || null,
      receiptHeader: parsed.PROVISION_RECEIPT_HEADER?.trim() || parsed.PROVISION_CAFE_NAME,
      timezone: parsed.PROVISION_TIMEZONE,
      upiId: parsed.PROVISION_UPI_ID?.trim() || null
    },
    subscription: {
      notes: parsed.PROVISION_NOTES?.trim() || 'Manual Phase 05 provisioning.',
      planCode: parsed.PROVISION_PLAN_CODE,
      trialEndsAt
    }
  })

  console.log(`provisioned cafe ${summary.cafeSlug} (${summary.cafeId})`)
  console.log(`owner ${summary.ownerEmail} (${summary.ownerUserId})`)
  console.log(`status ${summary.status}`)
  console.log(`plan ${summary.planCode}`)
  if (summary.trialEndsAt) console.log(`trial ends ${summary.trialEndsAt}`)
  console.log(`upsert tables ${summary.tablesUpserted}`)
  console.log(`upsert menu categories ${summary.menuCategoriesUpserted}`)
  console.log(`upsert menu items ${summary.menuItemsUpserted}`)
}

async function expireTrialsCommand(): Promise<void> {
  const result = await expireDueTrials(pool)

  console.log(`expired ${result.expired.length} trial(s)`)
  for (const trial of result.expired) {
    console.log(`${trial.cafeSlug} (${trial.cafeId}) ${trial.planCode} ended ${trial.trialEndsAt}`)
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

async function validateConfig(): Promise<void> {
  const config = await validateMenuTablesConfig(serviceRoot)

  console.log(
    `valid config (${config.tables.tables.length} tables, ${config.menu.categories.length} categories, ${config.menu.items.length} menu items)`
  )
}

async function main(): Promise<void> {
  const command = process.argv[2] as Command | undefined

  if (
    !command ||
    ![
      'migrate',
      'seed',
      'status',
      'tables',
      'create-admin',
      'provision-cafe',
      'expire-trials',
      'reset',
      'config:validate'
    ].includes(command)
  ) {
    throw new Error(
      'Usage: tsx src/db/cli.ts <migrate|seed|status|tables|create-admin|provision-cafe|expire-trials|reset|config:validate>'
    )
  }

  if (command === 'migrate') {
    await migrate()
  } else if (command === 'seed') {
    await seed()
  } else if (command === 'status') {
    await status()
  } else if (command === 'tables') {
    await tables()
  } else if (command === 'create-admin') {
    await createAdmin()
  } else if (command === 'provision-cafe') {
    await provisionCafeCommand()
  } else if (command === 'expire-trials') {
    await expireTrialsCommand()
  } else if (command === 'config:validate') {
    await validateConfig()
  } else {
    await reset()
  }
}

try {
  await main()
} finally {
  await pool.end()
}

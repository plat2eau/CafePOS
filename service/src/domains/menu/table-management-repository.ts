import type pg from 'pg'
import type {
  AdminTable,
  TableRequest,
  TableStatusRequest
} from '@cafepos/backend-contract'

import type { TenantReadScope } from './repository.js'

type TableRow = {
  id: string
  label: string
  is_active: boolean
  created_at: Date | string
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toTable(row: TableRow, cafeSlug: string): AdminTable {
  return {
    id: row.id,
    label: row.label,
    isActive: row.is_active,
    qrPath: `/c/${cafeSlug}/table/${encodeURIComponent(row.id)}`,
    createdAt: toIso(row.created_at)
  }
}

async function getCafeSlug(pool: pg.Pool, scope: TenantReadScope) {
  const result = await pool.query<{ slug: string }>(
    'select slug from public.cafes where id = $1',
    [scope.cafeId]
  )

  return result.rows[0]?.slug ?? 'default'
}

function toTableId(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'table'
}

async function getAvailableTableId(client: pg.Pool, scope: TenantReadScope, label: string) {
  const baseId = toTableId(label)

  for (let suffix = 0; suffix < 100; suffix += 1) {
    const id = suffix === 0 ? baseId : `${baseId}-${suffix + 1}`
    const existing = await client.query(
      'select 1 from public.tables where cafe_id = $1 and id = $2',
      [scope.cafeId, id]
    )

    if (!existing.rows[0]) return id
  }

  return `${baseId}-${Date.now()}`
}

export async function getAdminTables(pool: pg.Pool, scope: TenantReadScope) {
  const [slug, tables] = await Promise.all([
    getCafeSlug(pool, scope),
    pool.query<TableRow>(
      `
        select id, label, is_active, created_at
        from public.tables
        where cafe_id = $1
        order by is_active desc, label asc, id asc
      `,
      [scope.cafeId]
    )
  ])

  return { ok: true, tables: tables.rows.map((row) => toTable(row, slug)) }
}

export async function createTable(pool: pg.Pool, scope: TenantReadScope, input: TableRequest) {
  const slug = await getCafeSlug(pool, scope)
  const id = await getAvailableTableId(pool, scope, input.label)
  const result = await pool.query<TableRow>(
    `
      insert into public.tables (cafe_id, id, label)
      values ($1, $2, $3)
      returning id, label, is_active, created_at
    `,
    [scope.cafeId, id, input.label]
  )

  return { ok: true, table: toTable(result.rows[0], slug) }
}

export async function updateTable(
  pool: pg.Pool,
  scope: TenantReadScope,
  tableId: string,
  input: TableRequest
) {
  const slug = await getCafeSlug(pool, scope)
  const result = await pool.query<TableRow>(
    `
      update public.tables
      set label = $3
      where cafe_id = $1 and id = $2
      returning id, label, is_active, created_at
    `,
    [scope.cafeId, tableId, input.label]
  )

  return result.rows[0] ? { ok: true, table: toTable(result.rows[0], slug) } : null
}

export async function updateTableStatus(
  pool: pg.Pool,
  scope: TenantReadScope,
  tableId: string,
  input: TableStatusRequest
) {
  const slug = await getCafeSlug(pool, scope)
  const result = await pool.query<TableRow>(
    `
      update public.tables
      set is_active = $3
      where cafe_id = $1 and id = $2
      returning id, label, is_active, created_at
    `,
    [scope.cafeId, tableId, input.isActive]
  )

  return result.rows[0] ? { ok: true, table: toTable(result.rows[0], slug) } : null
}

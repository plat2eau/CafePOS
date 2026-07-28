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
  const result = await pool.query<TableRow>(
    `
      insert into public.tables (cafe_id, id, label)
      values ($1, $2, $3)
      returning id, label, is_active, created_at
    `,
    [scope.cafeId, input.id, input.label]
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

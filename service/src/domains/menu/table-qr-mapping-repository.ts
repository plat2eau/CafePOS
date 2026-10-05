import type pg from 'pg'
import type { TenantReadScope } from './repository.js'

export async function getTableQrMappings(pool: pg.Pool, scope: TenantReadScope, tableId: string) {
  const table = await pool.query('select 1 from public.tables where cafe_id=$1 and id=$2', [scope.cafeId, tableId])
  if (!table.rows[0]) return null
  const result = await pool.query<{ token: string }>(
    'select token from public.table_qr_mappings where cafe_id=$1 and table_id=$2 order by created_at,token',
    [scope.cafeId, tableId]
  )
  return { ok: true, mappings: result.rows.map(({ token }) => ({ token, qrPath: `/q/${token}` })) }
}

export async function attachTableQrMapping(pool: pg.Pool, scope: TenantReadScope, tableId: string, token: string) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const table = await client.query('select 1 from public.tables where cafe_id=$1 and id=$2 for key share', [scope.cafeId, tableId])
    if (!table.rows[0]) { await client.query('rollback'); return 'not_found' as const }
    const inserted = await client.query('insert into public.table_qr_mappings(token,cafe_id,table_id) values($1,$2,$3) on conflict(token) do nothing returning token', [token, scope.cafeId, tableId])
    const existing = await client.query('select 1 from public.table_qr_mappings where token=$1 and cafe_id=$2 and table_id=$3', [token, scope.cafeId, tableId])
    if (!existing.rows[0]) { await client.query('rollback'); return 'conflict' as const }
    await client.query('commit')
    return inserted.rowCount ? 'created' as const : 'existing' as const
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally { client.release() }
}

export async function deleteTableQrMapping(pool: pg.Pool, scope: TenantReadScope, tableId: string, token: string) {
  const result = await pool.query(
    'delete from public.table_qr_mappings where cafe_id=$1 and table_id=$2 and token=$3 returning token',
    [scope.cafeId, tableId, token]
  )
  return Boolean(result.rowCount)
}

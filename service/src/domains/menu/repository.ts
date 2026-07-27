import type pg from 'pg'

export type TenantReadScope = {
  cafeId: string
}

function logDbTiming(_traceId: string | undefined, _label: string, _startedAt: number) {
  return undefined
}

async function timedQuery<T>(
  traceId: string | undefined,
  label: string,
  query: Promise<T>
): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
}

export async function getMenuCategories(
  pool: pg.Pool,
  scope: TenantReadScope,
  traceId?: string
) {
  const result = await timedQuery(
    traceId,
    'getMenuCategories select menu_categories',
    pool.query(
      `
        select id, name, sort_order
        from public.menu_categories
        where cafe_id = $1
        order by sort_order asc
      `,
      [scope.cafeId]
    )
  )

  return result.rows
}

export async function getMenuItems(pool: pg.Pool, scope: TenantReadScope, traceId?: string) {
  const result = await timedQuery(
    traceId,
    'getMenuItems select menu_items',
    pool.query(
      `
        select
          id,
          category_id,
          name,
          description,
          price_cents,
          half_price_cents,
          full_price_cents,
          sort_order
        from public.menu_items
        where cafe_id = $1
          and is_available = true
        order by sort_order asc
      `,
      [scope.cafeId]
    )
  )

  return result.rows
}

export async function getTables(pool: pg.Pool, scope: TenantReadScope, traceId?: string) {
  const result = await timedQuery(
    traceId,
    'getTables select tables',
    pool.query(
      `
        select id, label, is_active
        from public.tables
        where cafe_id = $1
          and is_active = true
        order by label asc
      `,
      [scope.cafeId]
    )
  )

  return result.rows
}

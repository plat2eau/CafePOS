import type pg from 'pg'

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

export async function getMenuCategories(pool: pg.Pool, traceId?: string) {
  const result = await timedQuery(
    traceId,
    'getMenuCategories select menu_categories',
    pool.query(
      `
        select id, name, sort_order
        from public.menu_categories
        order by sort_order asc
      `
    )
  )

  return result.rows
}

export async function getMenuItems(pool: pg.Pool, traceId?: string) {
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
        where is_available = true
        order by sort_order asc
      `
    )
  )

  return result.rows
}

export async function getTables(pool: pg.Pool, traceId?: string) {
  const result = await timedQuery(
    traceId,
    'getTables select tables',
    pool.query(
      `
        select id, label, is_active
        from public.tables
        where is_active = true
        order by label asc
      `
    )
  )

  return result.rows
}

import type pg from 'pg'
import type {
  AdminMenuCategory,
  MenuCategoryOrderRequest,
  MenuCategoryRequest,
  MenuCategoryStatusRequest
} from '@cafepos/backend-contract'

export type TenantReadScope = {
  cafeId: string
}

type MenuCategoryRow = {
  id: string
  name: string
  sort_order: number
  is_active: boolean
  created_at: Date | string
  updated_at: Date | string
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toAdminMenuCategory(row: MenuCategoryRow): AdminMenuCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  }
}

function toCategoryId(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'category'
}

async function getAvailableCategoryId(
  client: pg.Pool | pg.PoolClient,
  scope: TenantReadScope,
  name: string
) {
  const baseId = toCategoryId(name)

  for (let suffix = 0; suffix < 100; suffix += 1) {
    const id = suffix === 0 ? baseId : `${baseId}-${suffix + 1}`
    const existing = await client.query(
      'select 1 from public.menu_categories where cafe_id = $1 and id = $2',
      [scope.cafeId, id]
    )

    if (!existing.rows[0]) {
      return id
    }
  }

  return `${baseId}-${Date.now()}`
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

function isUndefinedColumnError(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '42703'
}

export async function getMenuCategories(
  pool: pg.Pool,
  scope: TenantReadScope,
  traceId?: string
) {
  try {
    const result = await timedQuery(
      traceId,
      'getMenuCategories select active menu_categories',
      pool.query(
        `
          select id, name, sort_order
          from public.menu_categories
          where cafe_id = $1
            and is_active = true
          order by sort_order asc
        `,
        [scope.cafeId]
      )
    )

    return result.rows
  } catch (error) {
    if (!isUndefinedColumnError(error)) {
      throw error
    }

    const result = await timedQuery(
      traceId,
      'getMenuCategories select menu_categories legacy schema',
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
}

export async function getAdminMenuCategories(pool: pg.Pool, scope: TenantReadScope) {
  const result = await pool.query<MenuCategoryRow>(
    `
      select id, name, sort_order, is_active, created_at, updated_at
      from public.menu_categories
      where cafe_id = $1
      order by sort_order asc, name asc
    `,
    [scope.cafeId]
  )

  return {
    ok: true,
    categories: result.rows.map(toAdminMenuCategory)
  }
}

export async function updateMenuCategoryOrder(
  pool: pg.Pool,
  scope: TenantReadScope,
  input: MenuCategoryOrderRequest
) {
  const client = await pool.connect()

  try {
    await client.query('begin')

    const existing = await client.query<{ id: string }>(
      `
        select id
        from public.menu_categories
        where cafe_id = $1
          and id = any($2::text[])
      `,
      [scope.cafeId, input.categoryIds]
    )
    const existingIds = new Set(existing.rows.map((row) => row.id))
    const hasUnknownCategory = input.categoryIds.some((categoryId) => !existingIds.has(categoryId))

    if (hasUnknownCategory) {
      await client.query('rollback')
      return null
    }

    for (const [index, categoryId] of input.categoryIds.entries()) {
      await client.query(
        `
          update public.menu_categories
          set sort_order = $3,
              updated_at = now()
          where cafe_id = $1
            and id = $2
        `,
        [scope.cafeId, categoryId, index * 10]
      )
    }

    await client.query('commit')
    return { ok: true as const }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function createMenuCategory(
  pool: pg.Pool,
  scope: TenantReadScope,
  input: MenuCategoryRequest
) {
  const id = await getAvailableCategoryId(pool, scope, input.name)
  const result = await pool.query<MenuCategoryRow>(
    `
      insert into public.menu_categories (cafe_id, id, name, sort_order)
      values ($1, $2, $3, $4)
      returning id, name, sort_order, is_active, created_at, updated_at
    `,
    [scope.cafeId, id, input.name, input.sortOrder]
  )

  return {
    ok: true,
    category: toAdminMenuCategory(result.rows[0])
  }
}

export async function updateMenuCategory(
  pool: pg.Pool,
  scope: TenantReadScope,
  categoryId: string,
  input: MenuCategoryRequest
) {
  const result = await pool.query<MenuCategoryRow>(
    `
      update public.menu_categories
      set name = $3,
          sort_order = $4,
          updated_at = now()
      where cafe_id = $1
        and id = $2
      returning id, name, sort_order, is_active, created_at, updated_at
    `,
    [scope.cafeId, categoryId, input.name, input.sortOrder]
  )

  return result.rows[0]
    ? { ok: true, category: toAdminMenuCategory(result.rows[0]) }
    : null
}

export async function updateMenuCategoryStatus(
  pool: pg.Pool,
  scope: TenantReadScope,
  categoryId: string,
  input: MenuCategoryStatusRequest
) {
  const result = await pool.query<MenuCategoryRow>(
    `
      update public.menu_categories
      set is_active = $3,
          updated_at = now()
      where cafe_id = $1
        and id = $2
      returning id, name, sort_order, is_active, created_at, updated_at
    `,
    [scope.cafeId, categoryId, input.isActive]
  )

  return result.rows[0]
    ? { ok: true, category: toAdminMenuCategory(result.rows[0]) }
    : null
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
          diet_type,
          image_url,
          price_cents,
          half_price_cents,
          full_price_cents,
          is_available,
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

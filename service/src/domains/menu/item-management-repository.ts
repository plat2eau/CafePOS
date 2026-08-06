import type pg from 'pg'
import type {
  AdminMenuItem,
  MenuItemAvailabilityRequest,
  MenuItemOrderRequest,
  MenuItemRequest
} from '@cafepos/backend-contract'

import type { TenantReadScope } from './repository.js'

type MenuItemRow = {
  id: string
  category_id: string
  category_name: string
  name: string
  description: string | null
  diet_type: 'veg' | 'egg' | 'non-veg' | null
  image_url: string | null
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  sort_order: number
  is_available: boolean
  created_at: Date | string
  updated_at: Date | string
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toMenuItem(row: MenuItemRow): AdminMenuItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    name: row.name,
    description: row.description,
    dietType: row.diet_type,
    imageUrl: row.image_url,
    priceCents: row.price_cents,
    halfPriceCents: row.half_price_cents,
    fullPriceCents: row.full_price_cents,
    sortOrder: row.sort_order,
    isAvailable: row.is_available,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  }
}

function toItemId(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56) || 'item'
}

async function getAvailableItemId(client: pg.Pool, scope: TenantReadScope, name: string) {
  const baseId = toItemId(name)

  for (let suffix = 0; suffix < 100; suffix += 1) {
    const id = suffix === 0 ? baseId : `${baseId}-${suffix + 1}`
    const existing = await client.query(
      'select 1 from public.menu_items where cafe_id = $1 and id = $2',
      [scope.cafeId, id]
    )

    if (!existing.rows[0]) return id
  }

  return `${baseId}-${Date.now()}`
}

async function categoryExists(
  client: pg.Pool | pg.PoolClient,
  scope: TenantReadScope,
  categoryId: string
) {
  const result = await client.query(
    'select 1 from public.menu_categories where cafe_id = $1 and id = $2',
    [scope.cafeId, categoryId]
  )

  return Boolean(result.rows[0])
}

function menuItemSelect() {
  return `
    select
      items.id,
      items.category_id,
      categories.name as category_name,
      items.name,
      items.description,
      items.diet_type,
      items.image_url,
      items.price_cents,
      items.half_price_cents,
      items.full_price_cents,
      items.sort_order,
      items.is_available,
      items.created_at,
      items.updated_at
    from public.menu_items as items
    join public.menu_categories as categories
      on categories.cafe_id = items.cafe_id
      and categories.id = items.category_id
  `
}

export async function getAdminMenuItems(pool: pg.Pool, scope: TenantReadScope) {
  const result = await pool.query<MenuItemRow>(
    `
      ${menuItemSelect()}
      where items.cafe_id = $1
      order by categories.sort_order asc, items.sort_order asc, items.name asc
    `,
    [scope.cafeId]
  )

  return { ok: true, items: result.rows.map(toMenuItem) }
}

export async function createMenuItem(pool: pg.Pool, scope: TenantReadScope, input: MenuItemRequest) {
  if (!(await categoryExists(pool, scope, input.categoryId))) return null

  const id = await getAvailableItemId(pool, scope, input.name)
  const result = await pool.query<MenuItemRow>(
    `
      insert into public.menu_items (
        cafe_id, id, category_id, name, description, price_cents,
        half_price_cents, full_price_cents, sort_order, is_available, diet_type, image_url
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      returning *, (select name from public.menu_categories where cafe_id = $1 and id = $3) as category_name
    `,
    [
      scope.cafeId,
      id,
      input.categoryId,
      input.name,
      input.description,
      input.priceCents,
      input.halfPriceCents,
      input.fullPriceCents,
      input.sortOrder,
      input.isAvailable,
      input.dietType,
      input.imageUrl
    ]
  )

  return { ok: true, item: toMenuItem(result.rows[0]) }
}

export async function updateMenuItem(
  pool: pg.Pool,
  scope: TenantReadScope,
  itemId: string,
  input: MenuItemRequest
) {
  if (!(await categoryExists(pool, scope, input.categoryId))) return null

  const result = await pool.query<MenuItemRow>(
    `
      update public.menu_items
      set category_id = $3,
          name = $4,
          description = $5,
          price_cents = $6,
          half_price_cents = $7,
          full_price_cents = $8,
          sort_order = $9,
          is_available = $10,
          diet_type = $11,
          image_url = $12,
          updated_at = now()
      where cafe_id = $1 and id = $2
      returning *, (select name from public.menu_categories where cafe_id = $1 and id = $3) as category_name
    `,
    [
      scope.cafeId,
      itemId,
      input.categoryId,
      input.name,
      input.description,
      input.priceCents,
      input.halfPriceCents,
      input.fullPriceCents,
      input.sortOrder,
      input.isAvailable,
      input.dietType,
      input.imageUrl
    ]
  )

  return result.rows[0] ? { ok: true, item: toMenuItem(result.rows[0]) } : null
}

export async function updateMenuItemAvailability(
  pool: pg.Pool,
  scope: TenantReadScope,
  itemId: string,
  input: MenuItemAvailabilityRequest
) {
  const result = await pool.query<MenuItemRow>(
    `
      update public.menu_items
      set is_available = $3,
          updated_at = now()
      where cafe_id = $1 and id = $2
      returning *, (
        select name from public.menu_categories
        where cafe_id = public.menu_items.cafe_id and id = public.menu_items.category_id
      ) as category_name
    `,
    [scope.cafeId, itemId, input.isAvailable]
  )

  return result.rows[0] ? { ok: true, item: toMenuItem(result.rows[0]) } : null
}

export async function updateMenuItemOrder(
  pool: pg.Pool,
  scope: TenantReadScope,
  input: MenuItemOrderRequest
) {
  const client = await pool.connect()

  try {
    await client.query('begin')

    if (input.newCategory && !(await categoryExists(client, scope, input.newCategory.categoryId))) {
      await client.query('rollback')
      return null
    }

    const existingItems = await client.query<{ id: string }>(
      `
        select id
        from public.menu_items
        where cafe_id = $1 and id = any($2::text[])
      `,
      [scope.cafeId, input.itemIds]
    )
    const existingItemIds = new Set(existingItems.rows.map((row) => row.id))

    if (input.itemIds.some((itemId) => !existingItemIds.has(itemId))) {
      await client.query('rollback')
      return null
    }

    if (input.newCategory) {
      const moved = await client.query(
        `
          update public.menu_items
          set category_id = $3,
              updated_at = now()
          where cafe_id = $1 and id = $2
        `,
        [scope.cafeId, input.newCategory.itemId, input.newCategory.categoryId]
      )

      if (moved.rowCount === 0) {
        await client.query('rollback')
        return null
      }
    }

    for (const [index, itemId] of input.itemIds.entries()) {
      await client.query(
        `
          update public.menu_items
          set sort_order = $3,
              updated_at = now()
          where cafe_id = $1 and id = $2
        `,
        [scope.cafeId, itemId, index * 10]
      )
    }

    await client.query('commit')
    return { ok: true }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

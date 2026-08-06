import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import type pg from 'pg'
import { z } from 'zod'

const idSchema = z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/)

const tablesConfigSchema = z.object({
  tables: z
    .array(
      z.object({
        id: idSchema,
        label: z.string().trim().min(1).max(120),
        is_active: z.boolean().default(true)
      })
    )
    .min(1)
})

const menuConfigSchema = z.object({
  categories: z
    .array(
      z.object({
        id: idSchema,
        name: z.string().trim().min(1).max(120),
        sort_order: z.number().int().default(0)
      })
    )
    .min(1),
  items: z
    .array(
      z.object({
        id: idSchema,
        category_id: idSchema,
        name: z.string().trim().min(1).max(160),
        description: z.string().trim().max(500).nullable().default(null),
        diet_type: z.enum(['veg', 'egg', 'non-veg']).nullable().default(null),
        image_url: z.string().trim().max(500).nullable().default(null),
        price_cents: z.number().int().nonnegative(),
        half_price_cents: z.number().int().nonnegative().nullable().default(null),
        full_price_cents: z.number().int().nonnegative().nullable().default(null),
        is_available: z.boolean().default(true),
        sort_order: z.number().int().default(0)
      })
    )
    .min(1)
})

type TablesConfig = z.infer<typeof tablesConfigSchema>
type MenuConfig = z.infer<typeof menuConfigSchema>

export type MenuTablesConfig = {
  menu: MenuConfig
  tables: TablesConfig
}

type SyncSummary = {
  cafeId: string
  categoriesUpserted: number
  itemsDeactivated: number
  itemsUpserted: number
  tablesDeactivated: number
  tablesUpserted: number
}

function assertUnique(ids: string[], label: string): void {
  const seen = new Set<string>()

  for (const id of ids) {
    if (seen.has(id)) {
      throw new Error(`Duplicate ${label} id in config: ${id}`)
    }

    seen.add(id)
  }
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'))
}

export async function loadMenuTablesConfig(serviceRoot: string): Promise<MenuTablesConfig> {
  const [tablesJson, menuJson] = await Promise.all([
    readJson(resolve(serviceRoot, 'config/tables.json')),
    readJson(resolve(serviceRoot, 'config/menu.json'))
  ])
  const tables = tablesConfigSchema.parse(tablesJson)
  const menu = menuConfigSchema.parse(menuJson)

  assertUnique(
    tables.tables.map((table) => table.id),
    'table'
  )
  assertUnique(
    menu.categories.map((category) => category.id),
    'category'
  )
  assertUnique(
    menu.items.map((item) => item.id),
    'menu item'
  )

  const categoryIds = new Set(menu.categories.map((category) => category.id))

  for (const item of menu.items) {
    if (!categoryIds.has(item.category_id)) {
      throw new Error(`Menu item ${item.id} references missing category ${item.category_id}`)
    }

    const hasHalf = item.half_price_cents !== null
    const hasFull = item.full_price_cents !== null

    if (hasHalf !== hasFull) {
      throw new Error(`Menu item ${item.id} must define both half and full prices, or neither.`)
    }
  }

  return { menu, tables }
}

export async function validateMenuTablesConfig(serviceRoot: string): Promise<MenuTablesConfig> {
  return loadMenuTablesConfig(serviceRoot)
}

export async function syncMenuTablesConfigWithClient(
  client: pg.PoolClient,
  config: MenuTablesConfig,
  input: {
    cafeId: string
  }
): Promise<SyncSummary> {
  const cafeId = input.cafeId

  for (const table of config.tables.tables) {
    await client.query(
      `
          insert into public.tables (cafe_id, id, label, is_active)
          values ($1, $2, $3, $4)
          on conflict (cafe_id, id) do update
          set label = excluded.label,
              is_active = excluded.is_active
        `,
      [cafeId, table.id, table.label, table.is_active]
    )
  }

  const tableIds = config.tables.tables.map((table) => table.id)
  const deactivatedTables = await client.query(
    `
        update public.tables
        set is_active = false
        where cafe_id = $1
          and not (id = any($2::text[]))
          and is_active = true
    `,
    [cafeId, tableIds]
  )

  for (const category of config.menu.categories) {
    await client.query(
      `
          insert into public.menu_categories (cafe_id, id, name, sort_order)
          values ($1, $2, $3, $4)
          on conflict (cafe_id, id) do update
          set name = excluded.name,
              sort_order = excluded.sort_order
      `,
      [cafeId, category.id, category.name, category.sort_order]
    )
  }

  for (const item of config.menu.items) {
    await client.query(
      `
          insert into public.menu_items (
            cafe_id,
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
            sort_order,
            updated_at
          )
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
          on conflict (cafe_id, id) do update
          set category_id = excluded.category_id,
              name = excluded.name,
              description = excluded.description,
              diet_type = excluded.diet_type,
              image_url = excluded.image_url,
              price_cents = excluded.price_cents,
              half_price_cents = excluded.half_price_cents,
              full_price_cents = excluded.full_price_cents,
              is_available = excluded.is_available,
              sort_order = excluded.sort_order,
              updated_at = now()
      `,
      [
        cafeId,
        item.id,
        item.category_id,
        item.name,
        item.description,
        item.diet_type,
        item.image_url,
        item.price_cents,
        item.half_price_cents,
        item.full_price_cents,
        item.is_available,
        item.sort_order
      ]
    )
  }

  const itemIds = config.menu.items.map((item) => item.id)
  const deactivatedItems = await client.query(
    `
        update public.menu_items
        set is_available = false,
            updated_at = now()
        where cafe_id = $1
          and not (id = any($2::text[]))
          and is_available = true
    `,
    [cafeId, itemIds]
  )

  return {
    cafeId,
    categoriesUpserted: config.menu.categories.length,
    itemsDeactivated: deactivatedItems.rowCount ?? 0,
    itemsUpserted: config.menu.items.length,
    tablesDeactivated: deactivatedTables.rowCount ?? 0,
    tablesUpserted: config.tables.tables.length
  }
}

export async function syncMenuTablesConfig(
  pool: pg.Pool,
  config: MenuTablesConfig,
  input: {
    cafeId: string
  }
): Promise<SyncSummary> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const summary = await syncMenuTablesConfigWithClient(client, config, input)
    await client.query('commit')

    return summary
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

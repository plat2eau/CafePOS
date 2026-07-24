import pg from 'pg'
import { afterAll, describe, expect, test } from 'vitest'

import {
  loadMenuTablesConfig,
  syncMenuTablesConfig
} from '../../src/config-sync/menu-tables.js'
import { testDatabaseUrl } from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const syncCafeId = '44444444-4444-4444-8444-444444444444'

describe('menu and table config sync', () => {
  afterAll(async () => {
    await pool.end()
  })

  test('syncs menu and table config into an explicit cafe', async () => {
    await pool.query(
      `
        insert into public.cafes (id, slug, name, status)
        values ($1, 'config-sync-cafe', 'Config Sync Cafe', 'active')
        on conflict (id) do nothing
      `,
      [syncCafeId]
    )

    const config = await loadMenuTablesConfig(process.cwd() + '/service')
    const summary = await syncMenuTablesConfig(pool, config, {
      cafeId: syncCafeId
    })
    const counts = await pool.query<{
      categories: string
      items: string
      tables: string
    }>(
      `
        select
          (select count(*) from public.tables where cafe_id = $1) as tables,
          (select count(*) from public.menu_categories where cafe_id = $1) as categories,
          (select count(*) from public.menu_items where cafe_id = $1) as items
      `,
      [syncCafeId]
    )

    expect(summary).toMatchObject({
      cafeId: syncCafeId,
      categoriesUpserted: config.menu.categories.length,
      itemsUpserted: config.menu.items.length,
      tablesUpserted: config.tables.tables.length
    })
    expect(counts.rows[0]).toEqual({
      categories: String(config.menu.categories.length),
      items: String(config.menu.items.length),
      tables: String(config.tables.tables.length)
    })
  })
})

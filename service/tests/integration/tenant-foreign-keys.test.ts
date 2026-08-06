import pg from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { defaultCafeId } from '../../src/domains/tenancy/repository.js'
import { testDatabaseUrl } from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const otherCafeId = '33333333-3333-4333-8333-333333333333'

async function ensureOtherCafe() {
  await pool.query(
    `
      insert into public.cafes (id, slug, name, status)
      values ($1, 'fk-other-cafe', 'FK Other Cafe', 'active')
      on conflict (id) do nothing
    `,
    [otherCafeId]
  )
}

describe('tenant-aware foreign keys', () => {
  beforeAll(async () => {
    await ensureOtherCafe()
  })

  afterAll(async () => {
    await pool.end()
  })

  test('rejects menu items that reference another cafe category', async () => {
    await pool.query(
      `
        insert into public.menu_categories (cafe_id, id, name)
        values ($1, 'fk-category', 'FK Category')
        on conflict (cafe_id, id) do nothing
      `,
      [defaultCafeId]
    )

    await expect(
      pool.query(
        `
          insert into public.menu_items (cafe_id, id, category_id, name, price_cents)
          values ($1, 'fk-item', 'fk-category', 'FK Item', 10000)
        `,
        [otherCafeId]
      )
    ).rejects.toThrow()
  })

  test('rejects table workflows that reference another cafe table', async () => {
    await pool.query(
      `
        insert into public.tables (cafe_id, id, label)
        values ($1, 'fk-table', 'FK Table')
        on conflict (cafe_id, id) do nothing
      `,
      [defaultCafeId]
    )

    await expect(
      pool.query(
        `
          insert into public.table_sessions (cafe_id, table_id, guest_name)
          values ($1, 'fk-table', 'FK Guest')
        `,
        [otherCafeId]
      )
    ).rejects.toThrow()
  })

  test('rejects order items that reference another cafe order', async () => {
    const order = await pool.query<{ id: string }>(
      `
        insert into public.out_checks (cafe_id, customer_name)
        values ($1, 'FK Customer')
        returning id
      `,
      [defaultCafeId]
    )
    const outCheckId = order.rows[0].id
    const orderResult = await pool.query<{ id: string }>(
      `
        insert into public.orders (
          cafe_id,
          out_check_id,
          order_type,
          ordered_by_name
        )
        values ($1, $2, 'out', 'FK Customer')
        returning id
      `,
      [defaultCafeId, outCheckId]
    )

    await expect(
      pool.query(
        `
          insert into public.order_items (
            cafe_id,
            order_id,
            item_name,
            unit_price_cents,
            quantity,
            line_total_cents
          )
          values ($1, $2, 'FK Item', 10000, 1, 10000)
        `,
        [otherCafeId, orderResult.rows[0].id]
      )
    ).rejects.toThrow()
  })

  test('rejects purchase lines that reference another cafe purchase item', async () => {
    const vendor = await pool.query<{ id: string }>(
      `
        insert into public.vendors (cafe_id, name)
        values ($1, 'FK Vendor')
        returning id
      `,
      [otherCafeId]
    )
    const purchase = await pool.query<{ id: string }>(
      `
        insert into public.purchases (cafe_id, vendor_id)
        values ($1, $2)
        returning id
      `,
      [otherCafeId, vendor.rows[0].id]
    )
    const item = await pool.query<{ id: string }>(
      `
        insert into public.purchase_items (cafe_id, name)
        values ($1, 'FK Purchase Item')
        returning id
      `,
      [defaultCafeId]
    )

    await expect(
      pool.query(
        `
          insert into public.purchase_lines (
            cafe_id,
            purchase_id,
            purchase_item_id,
            item_name,
            quantity,
            unit,
            unit_price_cents,
            line_total_cents
          )
          values ($1, $2, $3, 'FK Purchase Item', 1, 'pcs', 10000, 10000)
        `,
        [otherCafeId, purchase.rows[0].id, item.rows[0].id]
      )
    ).rejects.toThrow()
  })

  test('rejects tab payments that reference another cafe tab account', async () => {
    const tab = await pool.query<{ id: string }>(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, 'FK Tab', '9000000999')
        returning id
      `,
      [defaultCafeId]
    )

    await expect(
      pool.query(
        `
          insert into public.tab_payments (cafe_id, tab_account_id, amount_cents)
          values ($1, $2, 10000)
        `,
        [otherCafeId, tab.rows[0].id]
      )
    ).rejects.toThrow()
  })
})

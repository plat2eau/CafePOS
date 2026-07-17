import type pg from 'pg'

export async function getMenuCategories(pool: pg.Pool) {
  const result = await pool.query(
    `
      select id, name, sort_order
      from public.menu_categories
      order by sort_order asc
    `
  )

  return result.rows
}

export async function getMenuItems(pool: pg.Pool) {
  const result = await pool.query(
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

  return result.rows
}

export async function getTables(pool: pg.Pool) {
  const result = await pool.query(
    `
      select id, label, is_active
      from public.tables
      where is_active = true
      order by label asc
    `
  )

  return result.rows
}

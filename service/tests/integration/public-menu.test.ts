import { expect, test } from 'vitest'
import { buildTestApp } from './helpers.js'
import { createTwoCafeTenantFixture, resetTwoCafeTenantFixture, withIntegrationPool } from './tenant-fixtures.js'

test('public menu is tenant scoped, filters unavailable items/categories, and never creates sessions', async () => {
  const app = await buildTestApp()
  try {
    const fixture = await withIntegrationPool(createTwoCafeTenantFixture)
    const before = await withIntegrationPool(pool => pool.query('select count(*)::int as count from public.table_sessions'))
    const a = await app.inject({url:'/c/phase-03-cafe-a/menu'})
    const b = await app.inject({url:'/c/phase-03-cafe-b/menu'})
    expect(a.statusCode).toBe(200); expect(b.statusCode).toBe(200)
    expect(a.headers['set-cookie']).toBeUndefined()
    expect(a.json().items[0].name).toBe('Phase 03 Cafe A Coffee')
    expect(b.json().items[0].name).toBe('Phase 03 Cafe B Coffee')
    expect(Object.keys(a.json()).sort()).toEqual(['cafe','categories','items','ok'])
    expect(a.json().items[0]).not.toHaveProperty('cafe_id')
    await withIntegrationPool(pool => pool.query('update public.menu_items set is_available=false where cafe_id=$1',[fixture.cafeA.cafeId]))
    expect((await app.inject({url:'/c/phase-03-cafe-a/menu'})).json().items).toEqual([])
    await withIntegrationPool(async pool => {
      await pool.query('update public.menu_items set is_available=true where cafe_id=$1',[fixture.cafeA.cafeId])
      await pool.query('update public.menu_categories set is_active=false where cafe_id=$1',[fixture.cafeA.cafeId])
    })
    const hidden = (await app.inject({url:'/c/phase-03-cafe-a/menu'})).json()
    expect(hidden.items).toEqual([]); expect(hidden.categories).toEqual([])
    expect((await app.inject({url:'/c/missing/menu'})).statusCode).toBe(404)
    const after = await withIntegrationPool(pool => pool.query('select count(*)::int as count from public.table_sessions'))
    expect(after.rows).toEqual(before.rows)
  } finally { await app.close(); await withIntegrationPool(resetTwoCafeTenantFixture) }
})

import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { buildTestApp } from './helpers.js'
import { createTwoCafeTenantFixture, resetTwoCafeTenantFixture, withIntegrationPool } from './tenant-fixtures.js'

test('global tokens resolve the owning cafe and survive edits while scoped aliases remain compatible', async () => {
  const app = await buildTestApp()
  try {
    const fixture = await withIntegrationPool(createTwoCafeTenantFixture)
    const tokens = await withIntegrationPool(async (pool) => {
      const result = await pool.query('select cafe_id from public.tables where id=$1', [fixture.sharedTableId])
      for (const row of result.rows) { row.qr_token = randomUUID(); await pool.query('insert into public.table_qr_mappings(token,cafe_id,table_id) values($1,$2,$3)',[row.qr_token,row.cafe_id,fixture.sharedTableId]) }
      await pool.query('update public.tables set qr_code=$1 where id=$2', ['legacy-alias', fixture.sharedTableId])
      return result.rows
    })
    for (const row of tokens) {
      const slug = row.cafe_id === fixture.cafeA.cafeId ? 'phase-03-cafe-a' : 'phase-03-cafe-b'
      const response = await app.inject({ url: `/q/${row.qr_token}/resolve` })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({ ok: true, cafeSlug: slug, tableId: fixture.sharedTableId, isActive: true })
      expect((await app.inject({ url: `/c/${slug}/tables/legacy-alias/resolve` })).statusCode).toBe(200)
      await withIntegrationPool(async (pool) => {
        await pool.query('update public.tables set label=$1,is_active=false where cafe_id=$2 and id=$3', ['Renamed', row.cafe_id, fixture.sharedTableId])
        await expect(pool.query('insert into public.table_qr_mappings(cafe_id,table_id,token) values($1,$2,$3)', [row.cafe_id, fixture.sharedTableId, row.qr_token])).rejects.toMatchObject({ code: '23505' })
      })
      expect((await app.inject({ url: `/q/${row.qr_token}/resolve` })).json().isActive).toBe(false)
    }
    const aToken = tokens.find(row => row.cafe_id === fixture.cafeA.cafeId)!.qr_token
    await withIntegrationPool(async (pool) => {
      await pool.query('update public.cafes set slug=$1 where id=$2', ['renamed-qr-cafe', fixture.cafeA.cafeId])
      await pool.query(`insert into public.tables(cafe_id,id,label) values($1,$2,$3)
        on conflict(cafe_id,id) do update set label=excluded.label`, [fixture.cafeA.cafeId, fixture.sharedTableId, 'Config rename'])
    })
    expect((await app.inject({ url: `/q/${aToken}/resolve` })).json().cafeSlug).toBe('renamed-qr-cafe')
    for (const token of ['invalid', '00000000-0000-4000-8000-000000000000']) {
      expect((await app.inject({ url: `/q/${token}/resolve` })).statusCode).toBe(404)
    }
  } finally {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  }
})

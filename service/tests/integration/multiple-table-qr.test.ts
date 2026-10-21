import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { buildTestApp, loginAdmin, adminHeaders, testAdmin } from './helpers.js'
import { createTwoCafeTenantFixture, resetTwoCafeTenantFixture, withIntegrationPool } from './tenant-fixtures.js'
import { attachTableQrMapping, deleteTableQrMapping, getTableQrMappings } from '../../src/domains/menu/table-qr-mapping-repository.js'

test('many hashes map to one table with global ownership and concurrent attachment protection', async () => {
  const app = await buildTestApp()
  try {
    const fixture = await withIntegrationPool(createTwoCafeTenantFixture)
    await withIntegrationPool(async pool => {
      const a = { cafeId: fixture.cafeA.cafeId }, b = { cafeId: fixture.cafeB.cafeId }
      const tokens = [randomUUID(), randomUUID()]
      for (const token of tokens) {
        expect(await attachTableQrMapping(pool, a, fixture.sharedTableId, token)).toBe('created')
        expect(await attachTableQrMapping(pool, a, fixture.sharedTableId, token)).toBe('existing')
        expect(await attachTableQrMapping(pool, b, fixture.sharedTableId, token)).toBe('conflict')
        const result = await app.inject({ url: `/q/${token}/resolve` })
        expect(result.json()).toMatchObject({ cafeSlug: 'phase-03-cafe-a', tableId: fixture.sharedTableId })
      }
      expect((await getTableQrMappings(pool, a, fixture.sharedTableId))?.mappings).toHaveLength(2)
      const race = randomUUID()
      const results = await Promise.all([attachTableQrMapping(pool, a, fixture.sharedTableId, race), attachTableQrMapping(pool, b, fixture.sharedTableId, race)])
      expect(results.sort()).toEqual(['conflict','created'])
      expect(await attachTableQrMapping(pool, a, 'missing', randomUUID())).toBe('not_found')
      expect(await deleteTableQrMapping(pool,b,fixture.sharedTableId,tokens[0])).toBe(false)
      expect((await app.inject({url:`/q/${tokens[0]}/resolve`})).statusCode).toBe(200)
      expect(await deleteTableQrMapping(pool,a,fixture.sharedTableId,tokens[0])).toBe(true)
      expect(await deleteTableQrMapping(pool,a,fixture.sharedTableId,tokens[0])).toBe(false)
      expect((await app.inject({url:`/q/${tokens[0]}/resolve`})).statusCode).toBe(404)
      expect((await app.inject({url:`/q/${tokens[1]}/resolve`})).statusCode).toBe(200)
      const created = await pool.query('insert into public.tables(cafe_id,id,label) values($1,$2,$3) returning id',[a.cafeId,'no-auto-qr','No auto QR'])
      expect((await getTableQrMappings(pool,a,created.rows[0].id))?.mappings).toEqual([])

    })
    const accessToken = await loginAdmin(app)
    await withIntegrationPool(async pool => {
      const user = await pool.query('select id from public.admin_users where email=$1',[testAdmin.email])
      await pool.query(`insert into public.cafe_memberships(cafe_id,user_id,role,status)
        values($1,$2,'admin','active') on conflict(cafe_id,user_id) do update set role='admin',status='active'`,[fixture.cafeA.cafeId,user.rows[0].id])
    })
    const headers = {...adminHeaders(accessToken),'x-cafepos-cafe-id':fixture.cafeA.cafeId}
    const deleteToken = randomUUID()
    const attached = await app.inject({method:'POST',url:`/admin/tables/${fixture.sharedTableId}/qr-mappings`,headers,payload:{token:deleteToken}})
    expect(attached.statusCode).toBe(200)
    expect((await app.inject({url:`/admin/tables/${fixture.sharedTableId}/qr-mappings`,headers})).statusCode).toBe(200)
    expect((await app.inject({method:'POST',url:'/admin/tables/missing/qr-mappings',headers,payload:{token:randomUUID()}})).statusCode).toBe(404)
    expect((await app.inject({method:'DELETE',url:`/admin/tables/${fixture.sharedTableId}/qr-mappings/${deleteToken}`,headers})).statusCode).toBe(200)
    expect((await app.inject({url:`/q/${deleteToken}/resolve`})).statusCode).toBe(404)
    await withIntegrationPool(pool => pool.query("update public.cafe_memberships set role='staff' where cafe_id=$1",[fixture.cafeA.cafeId]))
    const staffHeaders = {...adminHeaders(await loginAdmin(app)), 'x-cafepos-cafe-id':fixture.cafeA.cafeId}
    expect((await app.inject({method:'POST',url:`/admin/tables/${fixture.sharedTableId}/qr-mappings`,headers:staffHeaders,payload:{token:randomUUID()}})).statusCode).toBe(403)
    expect((await app.inject({method:'DELETE',url:`/admin/tables/${fixture.sharedTableId}/qr-mappings/${deleteToken}`,headers:staffHeaders})).statusCode).toBe(403)
    const response = await app.inject({method:'POST',url:`/admin/tables/${fixture.sharedTableId}/qr-mappings`,payload:{token:randomUUID()}})
    expect(response.statusCode).toBe(401)
  } finally { await app.close(); await withIntegrationPool(resetTwoCafeTenantFixture) }
})

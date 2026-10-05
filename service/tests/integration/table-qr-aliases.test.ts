import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { tableRequestSchema } from '@cafepos/backend-contract'
import { createTable, updateTable } from '../../src/domains/menu/table-management-repository.js'
import { buildTestApp } from './helpers.js'
import { createTwoCafeTenantFixture, resetTwoCafeTenantFixture, twoCafeFixtureIds, withIntegrationPool } from './tenant-fixtures.js'

describe('table QR aliases', () => {
  let app: FastifyInstance
  beforeAll(async () => {
    await withIntegrationPool(createTwoCafeTenantFixture)
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app?.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('resolves aliases within cafes while retaining legacy IDs and preserving label-only updates', async () => {
    await withIntegrationPool(async (pool) => {
      for (const cafeId of Object.values(twoCafeFixtureIds)) {
        await updateTable(pool, { cafeId }, 'phase-03-table', { label: 'Renamed', qrCode: 'entrance' })
        await updateTable(pool, { cafeId }, 'phase-03-table', { label: 'Renamed again' })
      }
    })
    for (const slug of ['phase-03-cafe-a', 'phase-03-cafe-b']) {
      for (const code of ['entrance', 'phase-03-table']) {
        const response = await app.inject({ url: `/c/${slug}/tables/${code}/resolve` })
        expect(response.statusCode).toBe(200)
        expect(response.json().table).toMatchObject({ id: 'phase-03-table', label: 'Renamed again' })
      }
    }
    expect((await app.inject({ url: '/c/missing/tables/entrance/resolve' })).statusCode).toBe(404)
    expect((await app.inject({ url: '/c/phase-03-cafe-a/tables/missing/resolve' })).statusCode).toBe(404)
  })

  test('rejects duplicate aliases, legacy collisions, and collisions through config-style SQL', async () => {
    await withIntegrationPool(async (pool) => {
      const scope = { cafeId: twoCafeFixtureIds.cafeA }
      const a = await createTable(pool, scope, { label: 'QR extra', qrCode: 'extra-code' })
      const b = await createTable(pool, scope, { label: 'QR other', qrCode: null })
      await expect(updateTable(pool, scope, b.table.id, { label: 'QR other', qrCode: 'extra-code' })).rejects.toMatchObject({ code: '23505' })
      await expect(updateTable(pool, scope, b.table.id, { label: 'QR other', qrCode: a.table.id })).rejects.toMatchObject({ code: '23505' })
      await expect(pool.query('insert into public.tables(cafe_id,id,label) values($1,$2,$3)', [scope.cafeId, 'extra-code', 'Config collision'])).rejects.toMatchObject({ code: '23505' })
      const results = await Promise.allSettled([
        updateTable(pool, scope, a.table.id, { label: 'QR extra', qrCode: 'race-code' }),
        updateTable(pool, scope, b.table.id, { label: 'QR other', qrCode: 'race-code' })
      ])
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
    })
  })

  test('serializes concurrent alias and legacy-ID allocation and preserves aliases during config sync', async () => {
    await withIntegrationPool(async (pool) => {
      const scope = { cafeId: twoCafeFixtureIds.cafeA }
      const a = await createTable(pool, scope, { label: 'Race target', qrCode: null })
      const results = await Promise.allSettled([
        updateTable(pool, scope, a.table.id, { label: 'Race target', qrCode: 'shared-namespace' }),
        pool.query('insert into public.tables(cafe_id,id,label) values($1,$2,$3)', [scope.cafeId, 'shared-namespace', 'Config target'])
      ])
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
      await updateTable(pool, scope, a.table.id, { label: 'Race target', qrCode: 'preserved-code' })
      await pool.query(`insert into public.tables(cafe_id,id,label,is_active) values($1,$2,$3,true)
        on conflict(cafe_id,id) do update set label=excluded.label,is_active=excluded.is_active`,
        [scope.cafeId, a.table.id, 'Config rename'])
      const result = await pool.query('select qr_code from public.tables where cafe_id=$1 and id=$2', [scope.cafeId, a.table.id])
      expect(result.rows[0].qr_code).toBe('preserved-code')
    })
  })

  test('clears and replaces aliases without changing IDs or inactive state', async () => {
    await withIntegrationPool(async (pool) => {
      await updateTable(pool, { cafeId: twoCafeFixtureIds.cafeA }, 'phase-03-table', { label: 'Renamed', qrCode: 'replacement' })
      await pool.query('update public.tables set is_active=false where cafe_id=$1 and id=$2', [twoCafeFixtureIds.cafeA, 'phase-03-table'])
    })
    expect((await app.inject({ url: '/c/phase-03-cafe-a/tables/entrance/resolve' })).statusCode).toBe(404)
    expect((await app.inject({ url: '/c/phase-03-cafe-a/tables/replacement/resolve' })).json().table.isActive).toBe(false)
    await withIntegrationPool((pool) => updateTable(pool, { cafeId: twoCafeFixtureIds.cafeA }, 'phase-03-table', { label: 'Renamed', qrCode: null }))
    expect((await app.inject({ url: '/c/phase-03-cafe-a/tables/replacement/resolve' })).statusCode).toBe(404)
    expect((await app.inject({ url: '/c/phase-03-cafe-a/tables/phase-03-table/resolve' })).statusCode).toBe(200)
  })

  test('normalizes safe codes and rejects invalid path values', () => {
    expect(tableRequestSchema.parse({ label: 'Table', qrCode: ' Entrance-1 ' }).qrCode).toBe('entrance-1')
    for (const qrCode of ['../table', 'a/b', '-start', 'end-', 'space code', '', 'x'.repeat(65)]) {
      expect(tableRequestSchema.safeParse({ label: 'Table', qrCode }).success).toBe(false)
    }
  })
})

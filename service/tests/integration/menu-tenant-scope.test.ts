import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { buildTestApp } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped menu and table reads', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('returns menu and tables for only the requested cafe slug', async () => {
    await withIntegrationPool(createTwoCafeTenantFixture)

    const [cafeACategories, cafeAItems, cafeATables, cafeBItems, cafeBTables] =
      await Promise.all([
        app.inject({
          method: 'GET',
          url: '/menu/categories?cafeSlug=phase-03-cafe-a'
        }),
        app.inject({
          method: 'GET',
          url: '/menu/items?cafeSlug=phase-03-cafe-a'
        }),
        app.inject({
          method: 'GET',
          url: '/menu/tables?cafeSlug=phase-03-cafe-a'
        }),
        app.inject({
          method: 'GET',
          url: '/menu/items?cafeSlug=phase-03-cafe-b'
        }),
        app.inject({
          method: 'GET',
          url: '/menu/tables?cafeSlug=phase-03-cafe-b'
        })
      ])

    expect(cafeACategories.statusCode).toBe(200)
    expect(cafeAItems.statusCode).toBe(200)
    expect(cafeATables.statusCode).toBe(200)
    expect(cafeBItems.statusCode).toBe(200)
    expect(cafeBTables.statusCode).toBe(200)
    expect(cafeACategories.json()).toEqual([
      expect.objectContaining({
        id: 'phase-03-category',
        name: 'Phase 03 Cafe A Drinks'
      })
    ])
    expect(cafeAItems.json()).toEqual([
      expect.objectContaining({
        id: 'phase-03-item',
        name: 'Phase 03 Cafe A Coffee'
      })
    ])
    expect(cafeATables.json()).toEqual([
      expect.objectContaining({
        id: 'phase-03-table',
        label: 'Phase 03 Cafe A Table'
      })
    ])
    expect(cafeBItems.json()).toEqual([
      expect.objectContaining({
        id: 'phase-03-item',
        name: 'Phase 03 Cafe B Coffee'
      })
    ])
    expect(cafeBTables.json()).toEqual([
      expect.objectContaining({
        id: 'phase-03-table',
        label: 'Phase 03 Cafe B Table'
      })
    ])
  })

  test('returns not found for an unknown cafe slug', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/menu/items?cafeSlug=missing-cafe'
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'not_found'
        })
      })
    )
  })
})

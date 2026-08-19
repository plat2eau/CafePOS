import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { buildTestApp } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped guest order placement', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('places orders only into the session cafe and validates cafe-owned menu items', async () => {
    const fixture = await withIntegrationPool(async (pool) => {
      const created = await createTwoCafeTenantFixture(pool)

      await pool.query(
        `
          insert into public.menu_items (cafe_id, id, category_id, name, price_cents)
          values ($1, 'phase-03-b-only-item', $2, 'Phase 03 Cafe B Only Coffee', 99000)
        `,
        [created.cafeB.cafeId, created.cafeB.menuCategoryId]
      )

      return created
    })
    const placed = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: 'tenant scoped',
        requestedItems: [
          {
            itemId: fixture.sharedMenuItemId,
            portion: null,
            quantity: 2
          }
        ],
        storedIdentity: {
          name: 'Cafe A Guest',
          phone: fixture.sharedCustomerPhone
        },
        tableId: fixture.sharedTableId
      },
      url: '/c/phase-03-cafe-a/orders/table'
    })
    const body = placed.json() as { ok: true; orderId: string }
    const crossCafe = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: '',
        requestedItems: [
          {
            itemId: fixture.sharedMenuItemId,
            portion: null,
            quantity: 1
          }
        ],
        storedIdentity: {
          name: 'Cafe A Guest',
          phone: fixture.sharedCustomerPhone
        },
        tableId: fixture.sharedTableId
      },
      url: '/c/phase-03-cafe-b/orders/table'
    })
    const cafeBOnlyItem = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: '',
        requestedItems: [
          {
            itemId: 'phase-03-b-only-item',
            portion: null,
            quantity: 1
          }
        ],
        storedIdentity: {
          name: 'Cafe A Guest',
          phone: fixture.sharedCustomerPhone
        },
        tableId: fixture.sharedTableId
      },
      url: '/c/phase-03-cafe-a/orders/table'
    })
    const tenantlessOrder = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: 'missing cafe',
        requestedItems: [
          {
            itemId: fixture.sharedMenuItemId,
            portion: null,
            quantity: 1
          }
        ],
        storedIdentity: {
          name: 'Cafe A Guest',
          phone: fixture.sharedCustomerPhone
        },
        tableId: fixture.sharedTableId
      },
      url: '/orders/table'
    })
    const persisted = await withIntegrationPool((pool) =>
      pool.query<{
        cafe_id: string
        item_name: string
        line_total_cents: number
        menu_item_id: string
        total_cents: number
      }>(
        `
          select
            orders.cafe_id,
            orders.total_cents,
            order_items.menu_item_id,
            order_items.item_name,
            order_items.line_total_cents
          from public.orders
          join public.order_items on order_items.cafe_id = orders.cafe_id
            and order_items.order_id = orders.id
          where orders.id = $1
        `,
        [body.orderId]
      )
    )

    expect(placed.statusCode).toBe(200)
    expect(body.ok).toBe(true)
    expect(persisted.rows).toEqual([
      {
        cafe_id: fixture.cafeA.cafeId,
        item_name: 'Phase 03 Cafe A Coffee',
        line_total_cents: 24000,
        menu_item_id: fixture.sharedMenuItemId,
        total_cents: 24000
      }
    ])
    expect(crossCafe.statusCode).toBe(200)
    expect(crossCafe.json()).toMatchObject({
      ok: false,
      message: 'Your session is no longer active. Please refresh your session and try again.'
    })
    expect(cafeBOnlyItem.statusCode).toBe(200)
    expect(cafeBOnlyItem.json()).toMatchObject({
      ok: false,
      message: 'One or more selected items are unavailable.'
    })
    expect(tenantlessOrder.statusCode).toBe(404)
  })
})

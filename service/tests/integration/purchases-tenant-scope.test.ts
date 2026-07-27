import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, loginAdmin, testAdmin } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

function purchasePayload(input: { itemId: string; vendorId: string }) {
  return {
    payload: {
      purchase: {
        vendor_id: input.vendorId,
        purchase_date: '2026-07-27',
        invoice_number: 'P03H-001',
        payment_status: 'paid',
        payment_method: 'upi',
        notes: null,
        subtotal_cents: 25000,
        tax_cents: 0,
        discount_cents: 0,
        total_cents: 25000
      },
      lines: [
        {
          purchase_item_id: input.itemId,
          item_name: 'Will be normalized',
          quantity: 1,
          unit: 'kg',
          unit_price_cents: 25000,
          line_total_cents: 25000
        }
      ]
    }
  }
}

describe('tenant-scoped purchases', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('protects vendors, purchase items, purchases, and lines by cafe', async () => {
    const fixture = await withIntegrationPool(async (pool) => {
      const created = await createTwoCafeTenantFixture(pool)
      const user = await pool.query<{ id: string }>(
        'select id from public.admin_users where email = $1 limit 1',
        [testAdmin.email]
      )

      for (const cafeId of [created.cafeA.cafeId, created.cafeB.cafeId]) {
        await pool.query(
          `
            insert into public.cafe_memberships (cafe_id, user_id, role, status)
            values ($1, $2, 'admin', 'active')
            on conflict (cafe_id, user_id) do update
            set role = excluded.role,
                status = excluded.status,
                updated_at = now()
          `,
          [cafeId, user.rows[0].id]
        )
      }

      return created
    })
    const accessToken = await loginAdmin(app)
    const cafeAHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeA.cafeId
    }
    const cafeBHeaders = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': fixture.cafeB.cafeId
    }

    const cafeAData = await app.inject({
      headers: cafeAHeaders,
      method: 'GET',
      url: '/admin/purchases-data'
    })
    const cafeBData = await app.inject({
      headers: cafeBHeaders,
      method: 'GET',
      url: '/admin/purchases-data'
    })
    const crossVendor = await app.inject({
      headers: cafeBHeaders,
      method: 'PATCH',
      payload: {
        isActive: false
      },
      url: `/admin/vendors/${fixture.cafeA.vendorId}`
    })
    const ownVendor = await app.inject({
      headers: cafeAHeaders,
      method: 'PATCH',
      payload: {
        isActive: true
      },
      url: `/admin/vendors/${fixture.cafeA.vendorId}`
    })
    const crossItem = await app.inject({
      headers: cafeBHeaders,
      method: 'PATCH',
      payload: {
        isActive: false
      },
      url: `/admin/purchase-items/${fixture.cafeA.purchaseItemId}`
    })
    const ownItem = await app.inject({
      headers: cafeAHeaders,
      method: 'PATCH',
      payload: {
        isActive: true
      },
      url: `/admin/purchase-items/${fixture.cafeA.purchaseItemId}`
    })
    const crossCreate = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: purchasePayload({
        itemId: fixture.cafeB.purchaseItemId,
        vendorId: fixture.cafeB.vendorId
      }),
      url: '/admin/purchases'
    })
    const ownCreate = await app.inject({
      headers: cafeAHeaders,
      method: 'POST',
      payload: purchasePayload({
        itemId: fixture.cafeA.purchaseItemId,
        vendorId: fixture.cafeA.vendorId
      }),
      url: '/admin/purchases'
    })
    const createdPurchaseId = ownCreate.json().purchaseId as string
    const crossUpdate = await app.inject({
      headers: cafeBHeaders,
      method: 'PATCH',
      payload: purchasePayload({
        itemId: fixture.cafeB.purchaseItemId,
        vendorId: fixture.cafeB.vendorId
      }),
      url: `/admin/purchases/${createdPurchaseId}`
    })
    const ownUpdate = await app.inject({
      headers: cafeAHeaders,
      method: 'PATCH',
      payload: purchasePayload({
        itemId: fixture.cafeA.purchaseItemId,
        vendorId: fixture.cafeA.vendorId
      }),
      url: `/admin/purchases/${createdPurchaseId}`
    })
    const crossDelete = await app.inject({
      headers: cafeBHeaders,
      method: 'DELETE',
      url: `/admin/purchases/${createdPurchaseId}`
    })
    const ownDelete = await app.inject({
      headers: cafeAHeaders,
      method: 'DELETE',
      url: `/admin/purchases/${createdPurchaseId}`
    })
    const persisted = await withIntegrationPool((pool) =>
      pool.query<{
        cafe_a_created_count: string
        cafe_a_fixture_purchase_count: string
        cafe_b_fixture_purchase_count: string
        created_by: string | null
      }>(
        `
          select
            (select count(*) from public.purchases where cafe_id = $1 and invoice_number = 'P03H-001')
              as cafe_a_created_count,
            (select count(*) from public.purchases where cafe_id = $1 and id = $3)
              as cafe_a_fixture_purchase_count,
            (select count(*) from public.purchases where cafe_id = $2 and id = $4)
              as cafe_b_fixture_purchase_count,
            (select created_by from public.purchases where cafe_id = $1 and id = $3)
              as created_by
        `,
        [fixture.cafeA.cafeId, fixture.cafeB.cafeId, fixture.cafeA.purchaseId, fixture.cafeB.purchaseId]
      )
    )

    expect(cafeAData.statusCode).toBe(200)
    expect(cafeAData.json()).toMatchObject({
      purchaseItems: [expect.objectContaining({ name: 'Phase 03 Cafe A Beans' })],
      purchases: [expect.objectContaining({ vendor_name: 'Phase 03 Cafe A Vendor' })],
      vendors: [expect.objectContaining({ name: 'Phase 03 Cafe A Vendor' })]
    })
    expect(cafeBData.json()).toMatchObject({
      purchaseItems: [expect.objectContaining({ name: 'Phase 03 Cafe B Beans' })],
      purchases: [expect.objectContaining({ vendor_name: 'Phase 03 Cafe B Vendor' })],
      vendors: [expect.objectContaining({ name: 'Phase 03 Cafe B Vendor' })]
    })
    expect(crossVendor.statusCode).toBe(404)
    expect(ownVendor.statusCode).toBe(200)
    expect(crossItem.statusCode).toBe(404)
    expect(ownItem.statusCode).toBe(200)
    expect(crossCreate.statusCode).toBe(404)
    expect(ownCreate.statusCode).toBe(200)
    expect(crossUpdate.statusCode).toBe(404)
    expect(ownUpdate.statusCode).toBe(200)
    expect(crossDelete.statusCode).toBe(404)
    expect(ownDelete.statusCode).toBe(200)
    expect(persisted.rows[0]).toMatchObject({
      cafe_a_created_count: '0',
      cafe_a_fixture_purchase_count: '1',
      cafe_b_fixture_purchase_count: '1'
    })
    expect(persisted.rows[0].created_by).toBe(fixture.cafeA.staffUserId)
  })
})

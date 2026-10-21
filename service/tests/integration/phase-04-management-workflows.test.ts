import type { FastifyInstance } from 'fastify'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { createAdminUser } from '../../src/domains/auth/repository.js'
import {
  adminHeaders,
  buildTestApp,
  getTestCafeId,
  loginAdmin,
  testAdmin,
  testCafeSlug,
  testDatabaseUrl
} from './helpers.js'

const phase04CafeId = '66666666-6666-4666-8666-666666666666'
const phase04StaffEmail = 'phase04-staff@cafepos.local'
const phase04StaffPassword = 'Phase04Staff123!'
const phase04Ids = {
  category: 'phase-04-drinks',
  foreignCategory: 'phase-04-foreign-category',
  item: 'phase-04-latte',
  table: 'phase-04-table'
}
let testCafeId = ''

async function withPhase04Pool<T>(callback: (pool: pg.Pool) => Promise<T>): Promise<T> {
  const pool = new pg.Pool({
    connectionString: testDatabaseUrl,
    ssl: false
  })

  try {
    return await callback(pool)
  } finally {
    await pool.end()
  }
}

async function resetPhase04Fixture() {
  await withPhase04Pool(async (pool) => {
    const testUsers = await pool.query<{ id: string }>(
      'select id from public.admin_users where email = any($1::text[])',
      [[phase04StaffEmail]]
    )
    const testUserIds = testUsers.rows.map((user) => user.id)

    await pool.query(
      'delete from public.menu_items where cafe_id = $1 or (cafe_id = $2 and id = $3)',
      [phase04CafeId, testCafeId, phase04Ids.item]
    )
    await pool.query(
      'delete from public.menu_categories where cafe_id = $1 or (cafe_id = $2 and id = $3)',
      [phase04CafeId, testCafeId, phase04Ids.category]
    )
    await pool.query('delete from public.table_qr_mappings where cafe_id=$1 or (cafe_id=$2 and table_id=$3)', [phase04CafeId, testCafeId, phase04Ids.table])
    await pool.query(
      'delete from public.tables where cafe_id = $1 or (cafe_id = $2 and id = $3)',
      [phase04CafeId, testCafeId, phase04Ids.table]
    )
    await pool.query('delete from public.admin_sessions where user_id = any($1::uuid[])', [
      testUserIds
    ])
    await pool.query(
      'delete from public.cafe_memberships where cafe_id = $1 or user_id = any($2::uuid[])',
      [phase04CafeId, testUserIds]
    )
    await pool.query('delete from public.cafe_settings where cafe_id = $1', [phase04CafeId])
    await pool.query('delete from public.cafes where id = $1', [phase04CafeId])
    await pool.query('delete from public.admin_users where email = $1', [phase04StaffEmail])
  })
}

async function restoreTestCafeSettings() {
  await withPhase04Pool(async (pool) => {
    await pool.query(
      `
        update public.cafes
        set name = 'CafePOS Test Cafe',
            status = 'active',
            updated_at = now()
        where id = $1
      `,
      [testCafeId]
    )
    await pool.query(
      `
        insert into public.cafe_settings (cafe_id, display_name, currency_code, timezone)
        values ($1, 'CafePOS Test Cafe', 'INR', 'Asia/Kolkata')
        on conflict (cafe_id) do update
        set display_name = excluded.display_name,
            address = null,
            phone = null,
            receipt_header = null,
            receipt_footer = null,
            upi_id = null,
            tax_registration_label = null,
            tax_registration_number = null,
            currency_code = excluded.currency_code,
            timezone = excluded.timezone,
            updated_at = now()
      `,
      [testCafeId]
    )
  })
}

async function setTestAdminRole(role: 'owner' | 'admin' | 'staff') {
  await withPhase04Pool(async (pool) => {
    const user = await pool.query<{ id: string }>(
      'select id from public.admin_users where email = $1 limit 1',
      [testAdmin.email]
    )

    await pool.query(
      `
        insert into public.cafe_memberships (cafe_id, user_id, role, status)
        values ($1, $2, $3, 'active')
        on conflict (cafe_id, user_id) do update
        set role = excluded.role,
            status = excluded.status,
            updated_at = now()
      `,
      [testCafeId, user.rows[0].id, role]
    )
  })
}

async function getTestAdminMembershipId() {
  return withPhase04Pool(async (pool) => {
    const result = await pool.query<{ id: string }>(
      `
        select memberships.id
        from public.cafe_memberships as memberships
        join public.admin_users as users on users.id = memberships.user_id
        where memberships.cafe_id = $1
          and users.email = $2
        limit 1
      `,
      [testCafeId, testAdmin.email]
    )

    return result.rows[0]?.id ?? ''
  })
}

async function createForeignCafeCategory() {
  await withPhase04Pool(async (pool) => {
    await pool.query(
      `
        insert into public.cafes (id, slug, name, status)
        values ($1, 'phase-04-foreign-cafe', 'Phase 04 Foreign Cafe', 'active')
      `,
      [phase04CafeId]
    )
    await pool.query(
      'insert into public.cafe_settings (cafe_id, display_name) values ($1, $2)',
      [phase04CafeId, 'Phase 04 Foreign Cafe']
    )
    await pool.query(
      'insert into public.menu_categories (cafe_id, id, name) values ($1, $2, $3)',
      [phase04CafeId, phase04Ids.foreignCategory, 'Foreign Drinks']
    )
  })
}

async function createPhase04StaffUser() {
  await withPhase04Pool((pool) =>
    createAdminUser(pool, {
      displayName: 'Phase 04 Staff',
      email: phase04StaffEmail,
      password: phase04StaffPassword
    })
  )
}

describe('phase 04 management workflows', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    testCafeId = await getTestCafeId()
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await resetPhase04Fixture()
    await restoreTestCafeSettings()
    await setTestAdminRole('owner')
  })

  beforeEach(async () => {
    await resetPhase04Fixture()
    await setTestAdminRole('admin')
  })

  test('lets owner save cafe settings and rejects staff edits', async () => {
    await setTestAdminRole('owner')
    const accessToken = await loginAdmin(app)
    const headers = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': testCafeId
    }
    const saved = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        address: '12 Pilot Street',
        currencyCode: 'INR',
        displayName: 'Phase 04 Cafe',
        darkColorScheme: 'charcoal-copper',
        lightColorScheme: 'jade-counter',
        logoDarkUrl: null,
        logoLightUrl: null,
        logoUrl: null,
        name: 'Phase 04 Cafe Legal',
        phone: '9876543210',
        receiptFooter: 'Thank you',
        receiptHeader: 'Phase 04 Receipt',
        serviceChargePercentage: 5,
        taxRegistrationLabel: 'GSTIN',
        taxRegistrationNumber: '29ABCDE1234F1Z5',
        taxPercentage: 18,
        timezone: 'Asia/Kolkata',
        upiId: 'phase04@upi'
      },
      url: '/admin/cafe-settings'
    })
    const readBack = await app.inject({
      headers,
      method: 'GET',
      url: '/admin/cafe-settings'
    })

    await setTestAdminRole('staff')
    const staffAccessToken = await loginAdmin(app)
    const staffEdit = await app.inject({
      headers: {
        ...adminHeaders(staffAccessToken),
        'x-cafepos-cafe-id': testCafeId
      },
      method: 'PATCH',
      payload: {
        address: null,
        currencyCode: 'INR',
        displayName: 'Staff Edit',
        darkColorScheme: 'charcoal-copper',
        lightColorScheme: 'jade-counter',
        logoDarkUrl: null,
        logoLightUrl: null,
        logoUrl: null,
        name: 'Staff Edit',
        phone: null,
        receiptFooter: null,
        receiptHeader: null,
        serviceChargePercentage: null,
        taxRegistrationLabel: null,
        taxRegistrationNumber: null,
        taxPercentage: null,
        timezone: 'Asia/Kolkata',
        upiId: null
      },
      url: '/admin/cafe-settings'
    })

    expect(saved.statusCode).toBe(200)
    expect(saved.json().settings).toMatchObject({
      address: '12 Pilot Street',
      displayName: 'Phase 04 Cafe',
      name: 'Phase 04 Cafe Legal',
      upiId: 'phase04@upi'
    })
    expect(readBack.statusCode).toBe(200)
    expect(readBack.json().settings).toMatchObject({
      displayName: 'Phase 04 Cafe',
      receiptHeader: 'Phase 04 Receipt'
    })
    expect(staffEdit.statusCode).toBe(403)
  })

  test('covers category and item create, edit, deactivate, availability, and ownership checks', async () => {
    await createForeignCafeCategory()
    const accessToken = await loginAdmin(app)
    const headers = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': testCafeId
    }
    const auditStartedAt = await withPhase04Pool((pool) =>
      pool.query<{ started_at: string }>('select now() as started_at')
    )
    const category = await app.inject({
      headers,
      method: 'POST',
      payload: {
        name: 'Phase 04 Drinks',
        sortOrder: 4
      },
      url: '/admin/menu/categories'
    })
    const categoryId = category.json().category.id as string
    const updatedCategory = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        name: 'Phase 04 Beverages',
        sortOrder: 2
      },
      url: `/admin/menu/categories/${categoryId}`
    })
    const deactivatedCategory = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        isActive: false
      },
      url: `/admin/menu/categories/${categoryId}/status`
    })
    const item = await app.inject({
      headers,
      method: 'POST',
      payload: {
        categoryId,
        description: 'Phase 04 menu item',
        dietType: null,
        fullPriceCents: 18000,
        halfPriceCents: 9500,
        imageUrl: null,
        isAvailable: true,
        name: 'Phase 04 Latte',
        priceCents: 18000,
        sortOrder: 3
      },
      url: '/admin/menu/items'
    })
    const itemId = item.json().item.id as string
    const unavailable = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        isAvailable: false
      },
      url: `/admin/menu/items/${itemId}/availability`
    })
    const foreignCategoryItem = await app.inject({
      headers,
      method: 'POST',
      payload: {
        categoryId: phase04Ids.foreignCategory,
        description: null,
        dietType: null,
        fullPriceCents: null,
        halfPriceCents: null,
        imageUrl: null,
        isAvailable: true,
        name: 'Wrong Cafe Latte',
        priceCents: 10000,
        sortOrder: 1
      },
      url: '/admin/menu/items'
    })
    const audit = await withPhase04Pool((pool) =>
      pool.query<{ action: string; entity_id: string | null; metadata: Record<string, unknown> }>(
        `
          select action, entity_id, metadata
          from public.audit_logs
          where cafe_id = $1
            and action like 'menu_item.%'
            and created_at >= $2
          order by created_at asc
        `,
        [testCafeId, auditStartedAt.rows[0].started_at]
      )
    )

    expect(category.statusCode).toBe(200)
    expect(categoryId).toBe(phase04Ids.category)
    expect(updatedCategory.statusCode).toBe(200)
    expect(updatedCategory.json().category).toMatchObject({
      isActive: true,
      name: 'Phase 04 Beverages',
      sortOrder: 2
    })
    expect(deactivatedCategory.statusCode).toBe(200)
    expect(deactivatedCategory.json().category.isActive).toBe(false)
    expect(item.statusCode).toBe(200)
    expect(itemId).toBe(phase04Ids.item)
    expect(unavailable.statusCode).toBe(200)
    expect(unavailable.json().item.isAvailable).toBe(false)
    expect(foreignCategoryItem.statusCode).toBe(404)
    expect(audit.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'menu_item.created',
          entity_id: phase04Ids.item
        }),
        expect.objectContaining({
          action: 'menu_item.availability_updated',
          entity_id: phase04Ids.item,
          metadata: {
            isAvailable: false
          }
        })
      ])
    )
  })

  test('auto-generates unique table IDs from labels', async () => {
    await createForeignCafeCategory()
    await withPhase04Pool((pool) =>
      pool.query('insert into public.tables (cafe_id, id, label) values ($1, $2, $3)', [
        phase04CafeId,
        phase04Ids.table,
        'Foreign Table'
      ])
    )
    const accessToken = await loginAdmin(app)
    const headers = {
      ...adminHeaders(accessToken),
      'x-cafepos-cafe-id': testCafeId
    }
    const created = await app.inject({
      headers,
      method: 'POST',
      payload: {
        label: 'Phase 04 Table'
      },
      url: '/admin/tables'
    })
    const duplicate = await app.inject({
      headers,
      method: 'POST',
      payload: {
        label: 'Phase 04 Table'
      },
      url: '/admin/tables'
    })
    const renamed = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        label: 'Renamed Phase 04 Table'
      },
      url: `/admin/tables/${phase04Ids.table}`
    })
    const deactivated = await app.inject({
      headers,
      method: 'PATCH',
      payload: {
        isActive: false
      },
      url: `/admin/tables/${phase04Ids.table}/status`
    })

    expect(created.statusCode).toBe(200)
    expect(created.json().table).toMatchObject({
      id: phase04Ids.table,
    })
    expect(duplicate.statusCode).toBe(200)
    expect(duplicate.json().table.id).toMatch(/^phase-04-table-\d+$/)
    expect(duplicate.json().table.id).not.toBe(phase04Ids.table)
    expect(renamed.statusCode).toBe(200)
    expect(renamed.json().table.label).toBe('Renamed Phase 04 Table')
    expect(deactivated.statusCode).toBe(200)
    expect(deactivated.json().table.isActive).toBe(false)
  })

  test('keeps staff mutations owner-only and removes cafe access after deactivation', async () => {
    await createPhase04StaffUser()
    await setTestAdminRole('owner')
    const ownerAccessToken = await loginAdmin(app)
    const ownerHeaders = {
      ...adminHeaders(ownerAccessToken),
      'x-cafepos-cafe-id': testCafeId
    }
    const invited = await app.inject({
      headers: ownerHeaders,
      method: 'POST',
      payload: {
        email: phase04StaffEmail,
        role: 'staff'
      },
      url: '/admin/staff'
    })
    const membershipId = invited.json().staffMember.membershipId as string
    const promoted = await app.inject({
      headers: ownerHeaders,
      method: 'PATCH',
      payload: {
        role: 'admin'
      },
      url: `/admin/staff/${membershipId}/role`
    })

    await setTestAdminRole('admin')
    const adminAccessToken = await loginAdmin(app)
    const adminMutation = await app.inject({
      headers: {
        ...adminHeaders(adminAccessToken),
        'x-cafepos-cafe-id': testCafeId
      },
      method: 'PATCH',
      payload: {
        status: 'deactivated'
      },
      url: `/admin/staff/${membershipId}/status`
    })

    await setTestAdminRole('owner')
    const ownerAccessTokenAfterRoleReset = await loginAdmin(app)
    const deactivated = await app.inject({
      headers: {
        ...adminHeaders(ownerAccessTokenAfterRoleReset),
        'x-cafepos-cafe-id': testCafeId
      },
      method: 'PATCH',
      payload: {
        status: 'deactivated'
      },
      url: `/admin/staff/${membershipId}/status`
    })
    const staffLogin = await app.inject({
      method: 'POST',
      payload: {
        email: phase04StaffEmail,
        password: phase04StaffPassword
      },
      url: '/auth/admin/login'
    })

    expect(invited.statusCode).toBe(200)
    expect(invited.json().staffMember).toMatchObject({
      email: phase04StaffEmail,
      role: 'staff',
      status: 'active'
    })
    expect(promoted.statusCode).toBe(200)
    expect(promoted.json().staffMember.role).toBe('admin')
    expect(adminMutation.statusCode).toBe(403)
    expect(deactivated.statusCode).toBe(200)
    expect(deactivated.json().staffMember.status).toBe('deactivated')
    expect(staffLogin.statusCode).toBe(200)
    expect(staffLogin.json().auth.memberships).toEqual([])
    expect(staffLogin.json().auth.activeCafe).toBeNull()
  })

  test('allows owner role edits but preserves at least one active owner', async () => {
    await createPhase04StaffUser()
    await setTestAdminRole('owner')
    const ownerAccessToken = await loginAdmin(app)
    const ownerHeaders = {
      ...adminHeaders(ownerAccessToken),
      'x-cafepos-cafe-id': testCafeId
    }
    const originalOwnerMembershipId = await getTestAdminMembershipId()
    const secondOwner = await app.inject({
      headers: ownerHeaders,
      method: 'POST',
      payload: {
        email: phase04StaffEmail,
        role: 'owner'
      },
      url: '/admin/staff'
    })
    const secondOwnerMembershipId = secondOwner.json().staffMember.membershipId as string
    const demotedSecondOwner = await app.inject({
      headers: ownerHeaders,
      method: 'PATCH',
      payload: {
        role: 'admin'
      },
      url: `/admin/staff/${secondOwnerMembershipId}/role`
    })
    const demoteFinalOwner = await app.inject({
      headers: ownerHeaders,
      method: 'PATCH',
      payload: {
        role: 'admin'
      },
      url: `/admin/staff/${originalOwnerMembershipId}/role`
    })
    const deactivateFinalOwner = await app.inject({
      headers: ownerHeaders,
      method: 'PATCH',
      payload: {
        status: 'deactivated'
      },
      url: `/admin/staff/${originalOwnerMembershipId}/status`
    })

    expect(secondOwner.statusCode).toBe(200)
    expect(secondOwner.json().staffMember.role).toBe('owner')
    expect(demotedSecondOwner.statusCode).toBe(200)
    expect(demotedSecondOwner.json().staffMember.role).toBe('admin')
    expect(demoteFinalOwner.statusCode).toBe(409)
    expect(demoteFinalOwner.json().error.message).toBe('A cafe must have at least one active owner.')
    expect(deactivateFinalOwner.statusCode).toBe(409)
    expect(deactivateFinalOwner.json().error.message).toBe('A cafe must have at least one active owner.')
  })
})

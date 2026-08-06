import pg from 'pg'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  loginAdmin,
  testDatabaseUrl
} from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const defaultCafeId = '11111111-1111-4111-8111-111111111111'

async function setDefaultCafeSubscriptionStatus(status: 'active' | 'disabled') {
  await pool.query(
    `
      insert into public.cafe_subscriptions (
        cafe_id,
        plan_code,
        status,
        disabled_at,
        notes
      )
      values (
        $1,
        'pilot_starter',
        $2,
        case when $2 = 'disabled' then now() else null end,
        'Integration status gate test.'
      )
      on conflict (cafe_id) do update
      set status = excluded.status,
          disabled_at = excluded.disabled_at,
          notes = excluded.notes,
          updated_at = now()
    `,
    [defaultCafeId, status]
  )
}

async function clearDefaultCafeEntitlementOverrides() {
  await pool.query(
    `
      update public.cafe_entitlements
      set max_staff_users = null,
          max_active_tables = null,
          max_active_menu_categories = null,
          max_active_menu_items = null,
          daily_order_soft_limit = null,
          updated_at = now()
      where cafe_id = $1
    `,
    [defaultCafeId]
  )
}

async function setDefaultCafeEntitlementOverride(column: string, value: number) {
  const allowedColumns = new Set([
    'active_live_session_limit',
    'daily_order_soft_limit',
    'max_active_menu_categories',
    'max_active_menu_items',
    'max_active_tables',
    'max_staff_users',
    'websocket_connection_limit'
  ])

  if (!allowedColumns.has(column)) {
    throw new Error(`Unsupported entitlement override: ${column}`)
  }

  await pool.query(
    `
      update public.cafe_entitlements
      set ${column} = $2,
          updated_at = now()
      where cafe_id = $1
    `,
    [defaultCafeId, value]
  )
}

async function countDefaultCafeResource(table: string, predicate: string) {
  const allowedTables = new Set(['menu_categories', 'menu_items', 'tables'])

  if (!allowedTables.has(table)) {
    throw new Error(`Unsupported count table: ${table}`)
  }

  const result = await pool.query<{ count: number }>(
    `select count(*)::int as count from public.${table} where cafe_id = $1 and ${predicate}`,
    [defaultCafeId]
  )

  return result.rows[0]?.count ?? 0
}

async function makeDefaultAdminOwner() {
  await setDefaultAdminMembershipRole('owner')
}

async function setDefaultAdminMembershipRole(role: 'admin' | 'owner') {
  await pool.query(
    `
      update public.cafe_memberships
      set role = $2,
          status = 'active',
          updated_at = now()
      where cafe_id = $1
        and user_id = (
          select id from public.admin_users where email = 'admin.test@cafepos.local'
        )
    `,
    [defaultCafeId, role]
  )
}

async function createAdminUserForLimitTest(email: string, displayName: string) {
  const result = await pool.query<{ id: string }>(
    `
      insert into public.admin_users (
        email,
        password_hash,
        password_salt,
        display_name,
        is_active
      )
      values (
        $1,
        'unused-hash',
        'unused-salt',
        $2,
        true
      )
      on conflict (email) do update
      set is_active = true,
          updated_at = now()
      returning id
    `,
    [email, displayName]
  )

  return result.rows[0].id
}

async function createActiveStaffMembership(userId: string) {
  await pool.query(
    `
      insert into public.cafe_memberships (cafe_id, user_id, role, status)
      values ($1, $2, 'staff', 'active')
      on conflict (cafe_id, user_id) do update
      set role = 'staff',
          status = 'active',
          updated_at = now()
    `,
    [defaultCafeId, userId]
  )
}

describe('cafe status entitlement gate', () => {
  beforeEach(async () => {
    await cleanMutableData()
    await setDefaultCafeSubscriptionStatus('active')
    await clearDefaultCafeEntitlementOverrides()
    await setDefaultAdminMembershipRole('admin')
  })

  afterAll(async () => {
    await setDefaultAdminMembershipRole('admin')
    await setDefaultCafeSubscriptionStatus('active')
    await pool.end()
  })

  test('blocks admin operational mutations for disabled cafes', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      await setDefaultCafeSubscriptionStatus('disabled')
      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          note: '',
          orderType: 'out',
          requestedItems: [],
          tableId: '1'
        },
        url: '/admin/orders'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('disabled')
    } finally {
      await app.close()
    }
  })

  test('blocks admin operational mutations without an active plan', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      await pool.query('delete from public.cafe_subscriptions where cafe_id = $1', [defaultCafeId])
      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          note: '',
          orderType: 'out',
          requestedItems: [],
          tableId: '1'
        },
        url: '/admin/orders'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('active plan')
    } finally {
      await app.close()
    }
  })

  test('blocks guest table session creation for disabled cafes', async () => {
    const app = await buildTestApp()

    try {
      await setDefaultCafeSubscriptionStatus('disabled')
      const response = await app.inject({
        method: 'POST',
        payload: {
          orderIdentity: {
            name: 'Disabled Guest',
            phone: '9000000001'
          }
        },
        url: '/tables/1/sessions'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('disabled')
    } finally {
      await app.close()
    }
  })

  test('blocks table creation at the active table limit', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const activeTables = await countDefaultCafeResource('tables', 'is_active = true')
      await setDefaultCafeEntitlementOverride('max_active_tables', activeTables)
      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          id: 'limit-table',
          label: 'Limit Table'
        },
        url: '/admin/tables'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('active tables')
    } finally {
      await app.close()
    }
  })

  test('blocks menu category and item creation at active limits', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const activeCategories = await countDefaultCafeResource('menu_categories', 'is_active = true')
      const activeItems = await countDefaultCafeResource('menu_items', 'is_available = true')
      await setDefaultCafeEntitlementOverride('max_active_menu_categories', activeCategories)
      await setDefaultCafeEntitlementOverride('max_active_menu_items', activeItems)

      const categoryResponse = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          name: 'Limit Category',
          sortOrder: 999
        },
        url: '/admin/menu/categories'
      })
      const itemResponse = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          categoryId: 'coffee',
          description: null,
          fullPriceCents: null,
          halfPriceCents: null,
          isAvailable: true,
          name: 'Limit Item',
          priceCents: 10000,
          sortOrder: 999
        },
        url: '/admin/menu/items'
      })

      expect(categoryResponse.statusCode).toBe(403)
      expect(categoryResponse.json().error.message).toContain('active menu categories')
      expect(itemResponse.statusCode).toBe(403)
      expect(itemResponse.json().error.message).toContain('active menu items')
    } finally {
      await app.close()
    }
  })

  test('blocks table orders at the daily order limit', async () => {
    const app = await buildTestApp()

    try {
      await setDefaultCafeEntitlementOverride('daily_order_soft_limit', 1)
      const sessionResponse = await app.inject({
        method: 'POST',
        payload: {
          orderIdentity: {
            name: 'Limit Guest',
            phone: '9000000002'
          }
        },
        url: '/tables/1/sessions'
      })
      const sessionId = sessionResponse.json().sessionId as string
      const payload = {
        currentSessionId: sessionId,
        note: '',
        requestedItems: [
          {
            itemId: 'c1',
            portion: null,
            quantity: 1
          }
        ],
        storedIdentity: {
          name: 'Limit Guest',
          phone: '9000000002'
        },
        tableId: '1'
      }
      const firstOrder = await app.inject({
        method: 'POST',
        payload,
        url: '/orders/table'
      })
      const secondOrder = await app.inject({
        method: 'POST',
        payload,
        url: '/orders/table'
      })

      expect(firstOrder.statusCode).toBe(200)
      expect(secondOrder.statusCode).toBe(403)
      expect(secondOrder.json().error.message).toContain('orders today')
    } finally {
      await app.close()
    }
  })

  test('blocks staff invites at the staff user limit', async () => {
    const app = await buildTestApp()

    try {
      await makeDefaultAdminOwner()
      const existingStaffId = await createAdminUserForLimitTest(
        'limit.existing@cafepos.local',
        'Existing Staff'
      )
      await createActiveStaffMembership(existingStaffId)
      await createAdminUserForLimitTest('limit.target@cafepos.local', 'Limit Target')
      const accessToken = await loginAdmin(app)
      await setDefaultCafeEntitlementOverride('max_staff_users', 1)
      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          email: 'limit.target@cafepos.local',
          role: 'staff'
        },
        url: '/admin/staff'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('staff users')
    } finally {
      await app.close()
    }
  })

  test('blocks live tickets at the active live session limit', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      await setDefaultCafeEntitlementOverride('active_live_session_limit', 1)
      const firstTicket = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        url: '/live/admin-ticket'
      })
      const secondTicket = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        url: '/live/admin-ticket'
      })

      expect(firstTicket.statusCode).toBe(200)
      expect(secondTicket.statusCode).toBe(429)
      expect(secondTicket.json().error.message).toContain('live ticket limit')
    } finally {
      await app.close()
    }
  })
})

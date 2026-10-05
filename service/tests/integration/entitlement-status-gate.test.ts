import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  createAdminOrder,
  createTab,
  getTestCafeId,
  loginAdmin,
  testCafeSlug,
  testDatabaseUrl
} from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

let testCafeId = ''

async function setTestCafeSubscriptionStatus(status: 'active' | 'disabled') {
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
        'starter',
        $2,
        case when $2 = 'disabled' then now() else null end,
        'Integration status gate test.'
      )
    `,
    [testCafeId, status]
  )
}

async function clearTestCafeEntitlementOverrides() {
  await pool.query(
    `
      update public.cafe_entitlements
      set max_staff_users = null,
          max_active_tables = null,
          max_active_menu_categories = null,
          max_active_menu_items = null,
          monthly_service_session_limit = null,
          updated_at = now()
      where cafe_id = $1
    `,
    [testCafeId]
  )
}

async function setTestCafeEntitlementOverride(column: string, value: number) {
  const allowedColumns = new Set([
    'active_live_session_limit',
    'max_active_menu_categories',
    'max_active_menu_items',
    'max_active_tables',
    'max_staff_users',
    'monthly_service_session_limit',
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
    [testCafeId, value]
  )
}

async function countTestCafeResource(table: string, predicate: string) {
  const allowedTables = new Set(['menu_categories', 'menu_items', 'tables'])

  if (!allowedTables.has(table)) {
    throw new Error(`Unsupported count table: ${table}`)
  }

  const result = await pool.query<{ count: number }>(
    `select count(*)::int as count from public.${table} where cafe_id = $1 and ${predicate}`,
    [testCafeId]
  )

  return result.rows[0]?.count ?? 0
}

async function insertTestCafeSubscriptionSnapshot(input: {
  planCode: string
  startedAt: string
  status: 'active' | 'disabled'
}) {
  await pool.query(
    `
      insert into public.cafe_subscriptions (
        cafe_id,
        plan_code,
        status,
        started_at,
        current_period_starts_at,
        disabled_at,
        notes
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $4,
        case when $3 = 'disabled' then $4::timestamptz else null end,
        'Integration subscription history test.'
      )
    `,
    [testCafeId, input.planCode, input.status, input.startedAt]
  )
}

async function ensureActiveTablesAtLeast(targetCount: number, tableIdPrefix: string) {
  const activeTables = await countTestCafeResource('tables', 'is_active = true')
  const rowsNeeded = Math.max(0, targetCount - activeTables)

  for (let index = 0; index < rowsNeeded; index += 1) {
    await pool.query(
      `
        insert into public.tables (cafe_id, id, label, is_active)
        values ($1, $2, $3, true)
        on conflict (cafe_id, id) do update
        set label = excluded.label,
            is_active = true
      `,
      [testCafeId, `${tableIdPrefix}${index}`, `Downgrade Limit Table ${index + 1}`]
    )
  }
}

async function makeTestAdminOwner() {
  await setTestAdminMembershipRole('owner')
}

async function setTestAdminMembershipRole(role: 'admin' | 'owner') {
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
    [testCafeId, role]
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
    [testCafeId, userId]
  )
}

describe('cafe status entitlement gate', () => {
  beforeAll(async () => {
    testCafeId = await getTestCafeId()
  })

  beforeEach(async () => {
    await cleanMutableData()
    await setTestCafeSubscriptionStatus('active')
    await clearTestCafeEntitlementOverrides()
    await setTestAdminMembershipRole('admin')
  })

  afterAll(async () => {
    await setTestAdminMembershipRole('owner')
    await setTestCafeSubscriptionStatus('active')
    await pool.end()
  })

  test('blocks admin operational mutations for disabled cafes', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      await setTestCafeSubscriptionStatus('disabled')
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
      await pool.query('delete from public.cafe_subscriptions where cafe_id = $1', [testCafeId])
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
      await setTestCafeSubscriptionStatus('disabled')
      const response = await app.inject({
        method: 'POST',
        payload: {
          orderIdentity: {
            name: 'Disabled Guest',
            phone: '9000000001'
          }
        },
        url: `/c/${testCafeSlug}/tables/1/sessions`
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
      const activeTables = await countTestCafeResource('tables', 'is_active = true')
      await setTestCafeEntitlementOverride('max_active_tables', activeTables)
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

  test('enforces lower table limits from the newest subscription after a downgrade', async () => {
    const app = await buildTestApp()
    const tablePrefix = 'downgrade-limit-table-'
    const blockedTableId = 'downgrade-limit-blocked'

    try {
      await pool.query('delete from public.cafe_subscriptions where cafe_id = $1', [testCafeId])
      await insertTestCafeSubscriptionSnapshot({
        planCode: 'pro',
        startedAt: '2026-08-01T00:00:00.000Z',
        status: 'active'
      })
      await insertTestCafeSubscriptionSnapshot({
        planCode: 'starter',
        startedAt: '2026-08-02T00:00:00.000Z',
        status: 'active'
      })
      await ensureActiveTablesAtLeast(10, tablePrefix)

      const accessToken = await loginAdmin(app)
      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          id: blockedTableId,
          label: 'Blocked Downgrade Limit Table'
        },
        url: '/admin/tables'
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('plan limit of 10 active tables')
    } finally {
      await pool.query('delete from public.table_qr_mappings where cafe_id=$1 and (table_id like $2 or table_id=$3)', [testCafeId, `${tablePrefix}%`, blockedTableId])
      await pool.query(
        `
          delete from public.tables
          where cafe_id = $1
            and (id like $2 or id = $3)
        `,
        [testCafeId, `${tablePrefix}%`, blockedTableId]
      )
      await setTestCafeSubscriptionStatus('active')
      await app.close()
    }
  })

  test('blocks menu category and item creation at active limits', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const activeCategories = await countTestCafeResource('menu_categories', 'is_active = true')
      const activeItems = await countTestCafeResource('menu_items', 'is_available = true')
      await setTestCafeEntitlementOverride('max_active_menu_categories', activeCategories)
      await setTestCafeEntitlementOverride('max_active_menu_items', activeItems)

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
          dietType: null,
          fullPriceCents: null,
          halfPriceCents: null,
          imageUrl: null,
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

  test('allows repeat orders inside one service session at the monthly service-session limit', async () => {
    const app = await buildTestApp()

    try {
      await setTestCafeEntitlementOverride('monthly_service_session_limit', 1)
      const sessionResponse = await app.inject({
        method: 'POST',
        payload: {
          orderIdentity: {
            name: 'Limit Guest',
            phone: '9000000002'
          }
        },
        url: `/c/${testCafeSlug}/tables/1/sessions`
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
        url: `/c/${testCafeSlug}/orders/table`
      })
      const secondOrder = await app.inject({
        method: 'POST',
        payload,
        url: `/c/${testCafeSlug}/orders/table`
      })

      expect(firstOrder.statusCode).toBe(200)
      expect(secondOrder.statusCode).toBe(200)
    } finally {
      await app.close()
    }
  })

  test('blocks new table sessions after the monthly service-session grace limit', async () => {
    const app = await buildTestApp()

    try {
      await setTestCafeEntitlementOverride('monthly_service_session_limit', 1)

      for (const tableId of ['1', '2']) {
        const response = await app.inject({
          method: 'POST',
          payload: {
            orderIdentity: {
              name: `Grace Guest ${tableId}`,
              phone: `900000010${tableId}`
            }
          },
          url: `/c/${testCafeSlug}/tables/${tableId}/sessions`
        })

        expect(response.statusCode).toBe(200)
        expect(response.json().ok).toBe(true)
      }

      const blocked = await app.inject({
        method: 'POST',
        payload: {
          orderIdentity: {
            name: 'Blocked Grace Guest',
            phone: '9000000103'
          }
        },
        url: `/c/${testCafeSlug}/tables/3/sessions`
      })

      expect(blocked.statusCode).toBe(403)
      expect(blocked.json().error.message).toContain('service sessions this billing period')
    } finally {
      await app.close()
    }
  })

  test('blocks staff invites at the staff user limit', async () => {
    const app = await buildTestApp()

    try {
      await makeTestAdminOwner()
      const existingStaffId = await createAdminUserForLimitTest(
        'limit.existing@cafepos.local',
        'Existing Staff'
      )
      await createActiveStaffMembership(existingStaffId)
      await createAdminUserForLimitTest('limit.target@cafepos.local', 'Limit Target')
      const accessToken = await loginAdmin(app)
      await setTestCafeEntitlementOverride('max_staff_users', 1)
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

  test('blocks out-check transfers for disabled cafes', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const outCheck = await createAdminOrder(app, accessToken, {
        customItems: [],
        customerName: 'Disabled Transfer Guest',
        customerPhone: '9000000104',
        items: [
          {
            itemId: 'c1',
            portion: null,
            quantity: 1
          }
        ],
        note: '',
        orderType: 'out'
      })
      const tab = await createTab(app, accessToken)

      await setTestCafeSubscriptionStatus('disabled')

      const response = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'POST',
        payload: {
          tabAccountId: tab.id
        },
        url: `/admin/out-checks/${outCheck.outCheckId}/transfer-to-tab`
      })

      expect(response.statusCode).toBe(403)
      expect(response.json().error.message).toContain('disabled')
    } finally {
      await app.close()
    }
  })

  test('blocks live tickets at the active live session limit', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      await setTestCafeEntitlementOverride('active_live_session_limit', 1)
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

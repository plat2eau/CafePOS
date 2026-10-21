import pg from 'pg'

import { testDatabaseUrl } from './helpers.js'

export const twoCafeFixtureIds = {
  cafeA: '44444444-4444-4444-8444-444444444444',
  cafeB: '55555555-5555-4555-8555-555555555555'
} as const

const fixtureUsers = [
  {
    cafeKey: 'cafeA',
    email: 'phase03a-owner@cafepos.local',
    id: '44444444-0001-4444-8444-444444444444',
    role: 'owner'
  },
  {
    cafeKey: 'cafeA',
    email: 'phase03a-admin@cafepos.local',
    id: '44444444-0002-4444-8444-444444444444',
    role: 'admin'
  },
  {
    cafeKey: 'cafeA',
    email: 'phase03a-staff@cafepos.local',
    id: '44444444-0003-4444-8444-444444444444',
    role: 'staff'
  },
  {
    cafeKey: 'cafeB',
    email: 'phase03b-owner@cafepos.local',
    id: '55555555-0001-4555-8555-555555555555',
    role: 'owner'
  },
  {
    cafeKey: 'cafeB',
    email: 'phase03b-admin@cafepos.local',
    id: '55555555-0002-4555-8555-555555555555',
    role: 'admin'
  },
  {
    cafeKey: 'cafeB',
    email: 'phase03b-staff@cafepos.local',
    id: '55555555-0003-4555-8555-555555555555',
    role: 'staff'
  }
] as const

type FixtureCafeKey = keyof typeof twoCafeFixtureIds

export type TenantFixtureCafe = {
  adminUserId: string
  cafeId: string
  menuCategoryId: string
  menuItemId: string
  orderId: string
  outCheckId: string
  purchaseId: string
  purchaseItemId: string
  serviceRequestId: string
  sessionId: string
  slug: string
  staffUserId: string
  tabAccountId: string
  tableId: string
  vendorId: string
}

export type TwoCafeTenantFixture = {
  cafeA: TenantFixtureCafe
  cafeB: TenantFixtureCafe
  sharedCustomerPhone: string
  sharedMenuItemId: string
  sharedTableId: string
}

export async function withIntegrationPool<T>(callback: (pool: pg.Pool) => Promise<T>): Promise<T> {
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

export async function resetTwoCafeTenantFixture(pool: pg.Pool): Promise<void> {
  const cafeIds = Object.values(twoCafeFixtureIds)
  const userIds = fixtureUsers.map((user) => user.id)
  const cafeScopedTables = [
    'table_qr_mappings',
    'tab_payments',
    'tab_charges',
    'purchase_lines',
    'purchases',
    'purchase_items',
    'vendors',
    'order_items',
    'orders',
    'service_requests',
    'out_checks',
    'table_sessions',
    'tab_accounts',
    'menu_items',
    'menu_categories',
    'tables'
  ]

  for (const tableName of cafeScopedTables) {
    await pool.query(`delete from public.${tableName} where cafe_id = any($1::uuid[])`, [cafeIds])
  }

  await pool.query(
    'delete from public.cafe_memberships where cafe_id = any($1::uuid[]) or user_id = any($2::uuid[])',
    [cafeIds, userIds]
  )
  await pool.query('delete from public.cafe_settings where cafe_id = any($1::uuid[])', [cafeIds])
  await pool.query('delete from public.cafes where id = any($1::uuid[])', [cafeIds])
  await pool.query('delete from public.admin_users where id = any($1::uuid[])', [userIds])
}

export async function createTwoCafeTenantFixture(pool: pg.Pool): Promise<TwoCafeTenantFixture> {
  await resetTwoCafeTenantFixture(pool)
  await createFixtureCafe(pool, 'cafeA', {
    name: 'Phase 03 Cafe A',
    slug: 'phase-03-cafe-a'
  })
  await createFixtureCafe(pool, 'cafeB', {
    name: 'Phase 03 Cafe B',
    slug: 'phase-03-cafe-b'
  })

  const cafeA = await createCafeWorkflowRows(pool, 'cafeA', 'Phase 03 Cafe A')
  const cafeB = await createCafeWorkflowRows(pool, 'cafeB', 'Phase 03 Cafe B')

  return {
    cafeA,
    cafeB,
    sharedCustomerPhone: '9000000303',
    sharedMenuItemId: 'phase-03-item',
    sharedTableId: 'phase-03-table'
  }
}

async function createFixtureCafe(
  pool: pg.Pool,
  cafeKey: FixtureCafeKey,
  input: {
    name: string
    slug: string
  }
): Promise<void> {
  const cafeId = twoCafeFixtureIds[cafeKey]

  await pool.query(
    `
      insert into public.cafes (id, slug, name, status)
      values ($1, $2, $3, 'active')
    `,
    [cafeId, input.slug, input.name]
  )
  await pool.query(
    `
      insert into public.cafe_settings (cafe_id, display_name, timezone)
      values ($1, $2, 'Asia/Kolkata')
    `,
    [cafeId, input.name]
  )
  await pool.query(
    `
      insert into public.cafe_subscriptions (cafe_id, plan_code, status, notes)
      values ($1, 'starter', 'active', 'Integration tenant fixture.')
    `,
    [cafeId]
  )
  await pool.query(
    `
      insert into public.cafe_entitlements (cafe_id, notes)
      values ($1, 'Uses plan defaults for integration tenant fixture.')
    `,
    [cafeId]
  )

  for (const user of fixtureUsers.filter((fixtureUser) => fixtureUser.cafeKey === cafeKey)) {
    await pool.query(
      `
        insert into public.admin_users (
          id,
          email,
          password_hash,
          password_salt,
          display_name,
          is_active
        )
        values ($1, $2, 'fixture-hash', 'fixture-salt', $3, true)
      `,
      [user.id, user.email, user.email]
    )
    await pool.query(
      `
        insert into public.cafe_memberships (cafe_id, user_id, role, status)
        values ($1, $2, $3, 'active')
      `,
      [cafeId, user.id, user.role]
    )
  }
}

async function createCafeWorkflowRows(
  pool: pg.Pool,
  cafeKey: FixtureCafeKey,
  cafeName: string
): Promise<TenantFixtureCafe> {
  const cafeId = twoCafeFixtureIds[cafeKey]
  const tableId = 'phase-03-table'
  const menuCategoryId = 'phase-03-category'
  const menuItemId = 'phase-03-item'
  const staffUserId = fixtureUsers.find(
    (user) => user.cafeKey === cafeKey && user.role === 'staff'
  )?.id
  const adminUserId = fixtureUsers.find(
    (user) => user.cafeKey === cafeKey && user.role === 'admin'
  )?.id

  if (!staffUserId || !adminUserId) {
    throw new Error(`Missing fixture users for ${cafeKey}.`)
  }

  await pool.query(
    `
      insert into public.tables (cafe_id, id, label)
      values ($1, $2, $3)
    `,
    [cafeId, tableId, `${cafeName} Table`]
  )
  await pool.query(
    `
      insert into public.menu_categories (cafe_id, id, name)
      values ($1, $2, $3)
    `,
    [cafeId, menuCategoryId, `${cafeName} Drinks`]
  )
  await pool.query(
    `
      insert into public.menu_items (cafe_id, id, category_id, name, price_cents)
      values ($1, $2, $3, $4, 12000)
    `,
    [cafeId, menuItemId, menuCategoryId, `${cafeName} Coffee`]
  )

  const session = await pool.query<{ id: string }>(
    `
      insert into public.table_sessions (cafe_id, table_id, guest_name, guest_phone)
      values ($1, $2, $3, '9000000303')
      returning id
    `,
    [cafeId, tableId, `${cafeName} Guest`]
  )
  const outCheck = await pool.query<{ id: string }>(
    `
      insert into public.out_checks (cafe_id, customer_name, customer_phone)
      values ($1, $2, '9000000303')
      returning id
    `,
    [cafeId, `${cafeName} Out Customer`]
  )
  const order = await pool.query<{ id: string }>(
    `
      insert into public.orders (
        cafe_id,
        session_id,
        table_id,
        order_type,
        total_cents,
        ordered_by_name,
        ordered_by_phone
      )
      values ($1, $2, $3, 'table', 12000, $4, '9000000303')
      returning id
    `,
    [cafeId, session.rows[0].id, tableId, `${cafeName} Guest`]
  )
  await pool.query(
    `
      insert into public.order_items (
        cafe_id,
        order_id,
        menu_item_id,
        item_name,
        unit_price_cents,
        quantity,
        line_total_cents
      )
      values ($1, $2, $3, $4, 12000, 1, 12000)
    `,
    [cafeId, order.rows[0].id, menuItemId, `${cafeName} Coffee`]
  )
  const serviceRequest = await pool.query<{ id: string }>(
    `
      insert into public.service_requests (cafe_id, session_id, table_id, request_type, note)
      values ($1, $2, $3, 'assistance', $4)
      returning id
    `,
    [cafeId, session.rows[0].id, tableId, `${cafeName} assistance`]
  )
  const tabAccount = await pool.query<{ id: string }>(
    `
      insert into public.tab_accounts (cafe_id, name, phone)
      values ($1, $2, '9000000303')
      returning id
    `,
    [cafeId, `${cafeName} Tab`]
  )
  await pool.query(
    `
      insert into public.tab_payments (cafe_id, tab_account_id, amount_cents)
      values ($1, $2, 5000)
    `,
    [cafeId, tabAccount.rows[0].id]
  )
  const vendor = await pool.query<{ id: string }>(
    `
      insert into public.vendors (cafe_id, name)
      values ($1, $2)
      returning id
    `,
    [cafeId, `${cafeName} Vendor`]
  )
  const purchaseItem = await pool.query<{ id: string }>(
    `
      insert into public.purchase_items (cafe_id, name)
      values ($1, $2)
      returning id
    `,
    [cafeId, `${cafeName} Beans`]
  )
  const purchase = await pool.query<{ id: string }>(
    `
      insert into public.purchases (
        cafe_id,
        vendor_id,
        subtotal_cents,
        total_cents,
        created_by
      )
      values ($1, $2, 70000, 70000, $3)
      returning id
    `,
    [cafeId, vendor.rows[0].id, staffUserId]
  )
  await pool.query(
    `
      insert into public.purchase_lines (
        cafe_id,
        purchase_id,
        purchase_item_id,
        item_name,
        quantity,
        unit,
        unit_price_cents,
        line_total_cents
      )
      values ($1, $2, $3, $4, 2, 'kg', 35000, 70000)
    `,
    [cafeId, purchase.rows[0].id, purchaseItem.rows[0].id, `${cafeName} Beans`]
  )

  return {
    adminUserId,
    cafeId,
    menuCategoryId,
    menuItemId,
    orderId: order.rows[0].id,
    outCheckId: outCheck.rows[0].id,
    purchaseId: purchase.rows[0].id,
    purchaseItemId: purchaseItem.rows[0].id,
    serviceRequestId: serviceRequest.rows[0].id,
    sessionId: session.rows[0].id,
    slug: cafeKey === 'cafeA' ? 'phase-03-cafe-a' : 'phase-03-cafe-b',
    staffUserId,
    tabAccountId: tabAccount.rows[0].id,
    tableId,
    vendorId: vendor.rows[0].id
  }
}

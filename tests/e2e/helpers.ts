import { createHash, randomBytes } from 'node:crypto'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import pg from 'pg'

export const adminUser = {
  email: 'admin.test@cafepos.local',
  password: 'TestAdmin123!'
}

export const serviceBaseUrl = process.env.E2E_SERVICE_BASE_URL ?? 'http://127.0.0.1:4100'
const appBaseUrl = process.env.E2E_APP_BASE_URL ?? 'http://127.0.0.1:3100'
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'
const accessTokenCookieName = 'cafepos-admin-access-token'
const refreshTokenCookieName = 'cafepos-admin-refresh-token'
const activeCafeCookieName = 'cafepos-admin-active-cafe-id'
export const testCafeSlug = 'cafepos-test-cafe'

export function guestTablePath(tableId: string) {
  return `/c/${testCafeSlug}/table/${tableId}`
}

export function guestTableSessionStorageKey(tableId: string) {
  return `cafepos-table-session-storage-${testCafeSlug}-${tableId}`
}

function createSessionToken() {
  return randomBytes(32).toString('base64url')
}

function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('base64url')
}

export async function getTestCafeId() {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const result = await pool.query<{ id: string }>(
      'select id from public.cafes where slug = $1 limit 1',
      [testCafeSlug]
    )

    expect(result.rows[0]?.id).toBeTruthy()
    return result.rows[0].id
  } finally {
    await pool.end()
  }
}

export async function cleanMutableData() {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    await pool.query(`
      truncate table
        public.purchase_lines,
        public.purchases,
        public.vendors,
        public.purchase_items,
        public.tab_payments,
        public.tab_charges,
        public.order_items,
        public.orders,
        public.service_requests,
        public.table_sessions,
        public.out_checks,
        public.tab_accounts,
        public.admin_sessions
      restart identity cascade
    `)
  } finally {
    await pool.end()
  }
}

export async function loginAdminInBrowser(page: Page) {
  const session = await createAdminSessionDirect()
  const appUrl = new URL(appBaseUrl)
  const cafeId = await getTestCafeId()

  await page.context().addCookies([
    {
      name: accessTokenCookieName,
      value: session.accessToken,
      domain: appUrl.hostname,
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 3
    },
    {
      name: refreshTokenCookieName,
      value: session.refreshToken,
      domain: appUrl.hostname,
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 3
    },
    {
      name: activeCafeCookieName,
      value: cafeId,
      domain: appUrl.hostname,
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 3
    }
  ])
  await page.goto('/admin/orders')
  await expect(page.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible()
  return session
}

export async function createAdminSessionDirect() {
  const accessToken = createSessionToken()
  const refreshToken = createSessionToken()
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const user = await pool.query<{ id: string }>(
      `
        select id
        from public.admin_users
        where email = $1
          and is_active = true
        limit 1
      `,
      [adminUser.email]
    )

    expect(user.rows[0]?.id).toBeTruthy()
    await pool.query(
      `
        insert into public.admin_sessions (
          user_id,
          access_token_hash,
          refresh_token_hash,
          access_expires_at,
          refresh_expires_at
        )
        values ($1, $2, $3, now() + interval '15 minutes', now() + interval '3 days')
      `,
      [user.rows[0].id, hashSessionToken(accessToken), hashSessionToken(refreshToken)]
    )

    return {
      accessToken,
      refreshToken
    }
  } finally {
    await pool.end()
  }
}

export async function expireAdminSessionAccessToken(refreshToken: string) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    await pool.query(
      `
        update public.admin_sessions
        set access_expires_at = now() - interval '1 minute'
        where refresh_token_hash = $1
      `,
      [hashSessionToken(refreshToken)]
    )
  } finally {
    await pool.end()
  }
}

export async function serviceLogin(_request: APIRequestContext) {
  const session = await createAdminSessionDirect()

  return session.accessToken
}

export async function createTableOrder(
  request: APIRequestContext,
  input: {
    itemId?: string
    name?: string
    phone?: string
    quantity?: number
    tableId: string
  }
) {
  const orderIdentity = {
    name: input.name ?? `Guest ${input.tableId}`,
    phone: input.phone ?? `90000000${input.tableId.padStart(2, '0')}`
  }
  const sessionResponse = await request.post(
    `${serviceBaseUrl}/c/${testCafeSlug}/tables/${input.tableId}/sessions`,
    {
      data: {
        orderIdentity
      }
    }
  )
  expect(sessionResponse.ok(), await sessionResponse.text()).toBeTruthy()
  const sessionBody = await sessionResponse.json()
  expect(sessionBody.ok, JSON.stringify(sessionBody)).toBeTruthy()

  const orderResponse = await request.post(`${serviceBaseUrl}/c/${testCafeSlug}/orders/table`, {
    data: {
      tableId: input.tableId,
      currentSessionId: sessionBody.sessionId,
      storedIdentity: orderIdentity,
      requestedItems: [
        {
          itemId: input.itemId ?? 'c1',
          quantity: input.quantity ?? 1,
          portion: null
        }
      ],
      note: ''
    }
  })
  expect(orderResponse.ok(), await orderResponse.text()).toBeTruthy()
  const order = await orderResponse.json()
  expect(order.ok, JSON.stringify(order)).toBeTruthy()

  return {
    sessionId: sessionBody.sessionId as string,
    order
  }
}

export async function createAdminOrder(
  request: APIRequestContext,
  accessToken: string,
  payload: unknown
) {
  const response = await request.post(`${serviceBaseUrl}/admin/orders`, {
    data: payload,
    headers: {
      authorization: `Bearer ${accessToken}`
    }
  })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

export async function getAdminOverview(request: APIRequestContext, accessToken: string) {
  const response = await request.get(`${serviceBaseUrl}/admin/overview`, {
    headers: {
      authorization: `Bearer ${accessToken}`
    }
  })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

export async function getActiveSessionPin(tableId: string) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const cafeId = await getTestCafeId()
    const result = await pool.query<{ session_pin: string }>(
      `
        select session_pin
        from public.table_sessions
        where table_id = $1
          and cafe_id = $2
          and status = 'active'
        limit 1
      `,
      [tableId, cafeId]
    )

    expect(result.rows[0]?.session_pin).toMatch(/^\d{4}$/)
    return result.rows[0].session_pin
  } finally {
    await pool.end()
  }
}

export async function createTabDirect(input = { name: 'E2E Tab', phone: '9111111111' }) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const cafeId = await getTestCafeId()
    const result = await pool.query<{ id: string }>(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, $2, $3)
        returning id
      `,
      [cafeId, input.name, input.phone]
    )

    return {
      tab: {
        id: result.rows[0].id
      }
    }
  } finally {
    await pool.end()
  }
}

export async function createChargedTabDirect(
  input = {
    name: 'Charged E2E Tab',
    phone: '9777777777',
    amountCents: 15000,
    orderCount: 1
  }
) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const cafeId = await getTestCafeId()
    const tab = await pool.query<{ id: string }>(
      `
        insert into public.tab_accounts (cafe_id, name, phone)
        values ($1, $2, $3)
        returning id
      `,
      [cafeId, input.name, input.phone]
    )
    const outCheck = await pool.query<{ id: string }>(
      `
        insert into public.out_checks (cafe_id, customer_name, customer_phone, status, closed_at)
        values ($1, $2, $3, 'closed', now())
        returning id
      `,
      [cafeId, input.name, input.phone]
    )
    await pool.query(
      `
        insert into public.tab_charges (
          tab_account_id,
          cafe_id,
          source_type,
          out_check_id,
          amount_cents,
          order_count
        )
        values ($1, $2, 'out_check', $3, $4, $5)
      `,
      [tab.rows[0].id, cafeId, outCheck.rows[0].id, input.amountCents, input.orderCount]
    )

    return {
      tab: {
        id: tab.rows[0].id
      }
    }
  } finally {
    await pool.end()
  }
}

export async function createTab(
  request: APIRequestContext,
  accessToken: string,
  input = { name: 'E2E Tab', phone: '9111111111' }
) {
  const response = await request.post(`${serviceBaseUrl}/admin/tabs`, {
    data: input,
    headers: {
      authorization: `Bearer ${accessToken}`
    }
  })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

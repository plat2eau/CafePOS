import { expect, type APIRequestContext, type Page } from '@playwright/test'
import pg from 'pg'

export const adminUser = {
  email: 'admin.test@cafepos.local',
  password: 'TestAdmin123!'
}

export const serviceBaseUrl = process.env.E2E_SERVICE_BASE_URL ?? 'http://127.0.0.1:4100'
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'

export async function cleanMutableData() {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    await pool.query(`
      truncate table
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
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(adminUser.email)
  await page.getByLabel('Password').fill(adminUser.password)
  await page.getByRole('button', { name: 'Sign in to admin' }).click()
  await expect(page.getByRole('heading', { name: 'Active sessions' })).toBeVisible()
}

export async function serviceLogin(request: APIRequestContext) {
  const response = await request.post(`${serviceBaseUrl}/auth/admin/login`, {
    data: adminUser
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()
  return body.session.accessToken as string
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
  const sessionResponse = await request.post(`${serviceBaseUrl}/tables/${input.tableId}/sessions`, {
    data: {
      orderIdentity
    }
  })
  expect(sessionResponse.ok(), await sessionResponse.text()).toBeTruthy()
  const sessionBody = await sessionResponse.json()
  expect(sessionBody.ok, JSON.stringify(sessionBody)).toBeTruthy()

  const orderResponse = await request.post(`${serviceBaseUrl}/orders/table`, {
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

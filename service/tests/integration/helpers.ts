import type { FastifyInstance } from 'fastify'
import pg from 'pg'
import { expect } from 'vitest'

import { buildApp } from '../../src/app.js'
import type { ServiceConfig } from '../../src/infra/config/env.js'

export const testDatabaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'

export const testAdmin = {
  email: 'admin.test@cafepos.local',
  password: 'TestAdmin123!'
}

export const testCafeSlug = 'cafepos-test-cafe'
export const integrationTestCafeId =
  process.env.TEST_CAFE_ID ?? '265fc61c-19ec-407c-ae38-d6c5418086e9'

export async function getTestCafeId() {
  const pool = new pg.Pool({
    connectionString: testDatabaseUrl,
    ssl: false
  })

  try {
    const result = await pool.query<{ id: string }>(
      'select id from public.cafes where slug = $1 limit 1',
      [testCafeSlug]
    )

    expect(result.rows[0]?.id).toBe(integrationTestCafeId)
    return result.rows[0].id
  } finally {
    await pool.end()
  }
}

export function getTestConfig(): ServiceConfig {
  return {
    DATABASE_SSL: false,
    DATABASE_URL: testDatabaseUrl,
    FRONTEND_ORIGIN: 'http://127.0.0.1:3100',
    PORT: 4100,
    SERVICE_HOST: '127.0.0.1',
    SUPPORT_CONSOLE_KEY: 'integration-support-key'
  }
}

export async function buildTestApp() {
  const app = await buildApp(getTestConfig())
  await app.ready()
  return app
}

export async function cleanMutableData() {
  const pool = new pg.Pool({
    connectionString: testDatabaseUrl,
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

export async function loginAdmin(app: FastifyInstance) {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/admin/login',
    payload: testAdmin
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)
  return body.session.accessToken as string
}

export function adminHeaders(accessToken: string) {
  return {
    authorization: `Bearer ${accessToken}`
  }
}

export async function createTableSession(
  app: FastifyInstance,
  input: {
    name?: string
    phone?: string
    tableId?: string
  } = {}
) {
  const tableId = input.tableId ?? '1'
  const orderIdentity = {
    name: input.name ?? `Guest ${tableId}`,
    phone: input.phone ?? `90000000${tableId.padStart(2, '0')}`
  }
  const response = await app.inject({
    method: 'POST',
    url: `/c/${testCafeSlug}/tables/${tableId}/sessions`,
    payload: {
      orderIdentity
    }
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)

  return {
    orderIdentity,
    sessionId: body.sessionId as string,
    tableId
  }
}

export async function placeTableOrder(
  app: FastifyInstance,
  input: {
    itemId?: string
    name?: string
    phone?: string
    quantity?: number
    sessionId?: string
    tableId?: string
  } = {}
) {
  const session =
    input.sessionId && input.tableId
      ? {
          orderIdentity: {
            name: input.name ?? `Guest ${input.tableId}`,
            phone: input.phone ?? `90000000${input.tableId.padStart(2, '0')}`
          },
          sessionId: input.sessionId,
          tableId: input.tableId
        }
      : await createTableSession(app, input)

  const response = await app.inject({
    method: 'POST',
    url: `/c/${testCafeSlug}/orders/table`,
    payload: {
      currentSessionId: session.sessionId,
      note: '',
      requestedItems: [
        {
          itemId: input.itemId ?? 'c1',
          portion: null,
          quantity: input.quantity ?? 1
        }
      ],
      storedIdentity: session.orderIdentity,
      tableId: session.tableId
    }
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)

  return {
    ...session,
    orderId: body.orderId as string
  }
}

export async function createAdminOrder(
  app: FastifyInstance,
  accessToken: string,
  payload: unknown
) {
  const response = await app.inject({
    headers: adminHeaders(accessToken),
    method: 'POST',
    payload,
    url: '/admin/orders'
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)
  return body
}

export async function createTab(app: FastifyInstance, accessToken: string) {
  const response = await app.inject({
    headers: adminHeaders(accessToken),
    method: 'POST',
    payload: {
      name: 'Integration Tab',
      phone: '9111111111'
    },
    url: '/admin/tabs'
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)
  return body.tab as { id: string }
}

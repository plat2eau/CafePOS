import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, cleanMutableData, testAdmin } from './helpers.js'

type AdminSession = {
  accessToken: string
  refreshToken: string
}

async function loginAdminSession(app: FastifyInstance): Promise<AdminSession> {
  const response = await app.inject({
    method: 'POST',
    payload: testAdmin,
    url: '/auth/admin/login'
  })

  expect(response.statusCode).toBe(200)
  const body = response.json()
  expect(body.ok).toBe(true)

  return body.session as AdminSession
}

async function verifyAdminSession(app: FastifyInstance, session: AdminSession) {
  return app.inject({
    headers: adminHeaders(session.accessToken),
    method: 'GET',
    url: '/auth/admin/me'
  })
}

describe('admin auth sessions', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await cleanMutableData()
  })

  test('keeps separate admin logins active and logs out only the requested session', async () => {
    const firstSession = await loginAdminSession(app)
    const secondSession = await loginAdminSession(app)

    expect((await verifyAdminSession(app, firstSession)).statusCode).toBe(200)
    expect((await verifyAdminSession(app, secondSession)).statusCode).toBe(200)

    const logout = await app.inject({
      method: 'POST',
      payload: secondSession,
      url: '/auth/admin/logout'
    })

    expect(logout.statusCode).toBe(200)
    expect((await verifyAdminSession(app, firstSession)).statusCode).toBe(200)
    expect((await verifyAdminSession(app, secondSession)).statusCode).toBe(401)
  })
})

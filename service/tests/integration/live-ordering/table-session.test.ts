import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  createTableSession,
  loginAdmin,
  testCafeSlug
} from '../helpers.js'

describe('live ordering table sessions', () => {
  let app: FastifyInstance
  let accessToken: string

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await cleanMutableData()
    accessToken = await loginAdmin(app)
  })

  test('protects occupied table sessions with PIN verification and restores only active sessions', async () => {
    const session = await createTableSession(app, {
      name: 'Original Guest',
      phone: '9000000010',
      tableId: '1'
    })

    const withoutPin = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'New Guest',
          phone: '9000000011'
        }
      },
      url: `/c/${testCafeSlug}/tables/1/sessions`
    })

    expect(withoutPin.statusCode).toBe(200)
    expect(withoutPin.json()).toMatchObject({
      ok: false,
      message: 'Enter the 4-digit session PIN to open this table.'
    })

    const wrongPin = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'New Guest',
          phone: '9000000011'
        },
        providedPin: '0000'
      },
      url: `/c/${testCafeSlug}/tables/1/sessions`
    })

    expect(wrongPin.statusCode).toBe(200)
    expect(wrongPin.json()).toMatchObject({
      ok: false,
      message: 'That PIN is incorrect for this table.'
    })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })
    const activeSession = overview
      .json()
      .sessions.find((candidate: { table_id: string }) => candidate.table_id === '1')

    expect(activeSession).toMatchObject({
      guest_name: 'Original Guest',
      id: session.sessionId,
      table_id: '1'
    })
    expect(activeSession.session_pin).toMatch(/^\d{4}$/)

    const verified = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'New Guest',
          phone: '9000000011'
        },
        providedPin: activeSession.session_pin
      },
      url: `/c/${testCafeSlug}/tables/1/sessions`
    })

    expect(verified.statusCode).toBe(200)
    expect(verified.json()).toMatchObject({
      ok: true,
      outcome: 'verified_existing',
      sessionId: session.sessionId
    })

    const restored = await app.inject({
      method: 'POST',
      payload: {
        sessionId: session.sessionId
      },
      url: `/c/${testCafeSlug}/tables/1/sessions/restore`
    })

    expect(restored.statusCode).toBe(200)
    expect(restored.json()).toMatchObject({
      ok: true,
      session: {
        guest_name: 'Original Guest',
        id: session.sessionId
      }
    })

    await app.inject({
      headers: adminHeaders(accessToken),
      method: 'DELETE',
      payload: {
        sessionId: session.sessionId
      },
      url: '/admin/tables/1/session'
    })

    const closedRestore = await app.inject({
      method: 'POST',
      payload: {
        sessionId: session.sessionId
      },
      url: `/c/${testCafeSlug}/tables/1/sessions/restore`
    })

    expect(closedRestore.statusCode).toBe(404)
    expect(closedRestore.json()).toMatchObject({
      error: {
        code: 'not_found'
      },
      ok: false
    })
  })
})

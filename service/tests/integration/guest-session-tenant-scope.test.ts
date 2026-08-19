import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { buildTestApp } from './helpers.js'
import {
  createTwoCafeTenantFixture,
  resetTwoCafeTenantFixture,
  withIntegrationPool
} from './tenant-fixtures.js'

describe('tenant-scoped guest table sessions', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
    await withIntegrationPool(resetTwoCafeTenantFixture)
  })

  test('creates table sessions only inside the requested cafe slug', async () => {
    await withIntegrationPool(async (pool) => {
      const fixture = await createTwoCafeTenantFixture(pool)

      await pool.query(
        `
          insert into public.tables (cafe_id, id, label)
          values ($1, 'phase-03-new-table', 'Phase 03 Cafe A New Table')
        `,
        [fixture.cafeA.cafeId]
      )
    })

    const created = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'Cafe A Guest',
          phone: '9000000310'
        }
      },
      url: '/c/phase-03-cafe-a/tables/phase-03-new-table/sessions'
    })
    const crossCafe = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'Cafe B Guest',
          phone: '9000000311'
        }
      },
      url: '/c/phase-03-cafe-b/tables/phase-03-new-table/sessions'
    })

    expect(created.statusCode).toBe(200)
    expect(created.json()).toMatchObject({
      ok: true,
      outcome: 'created'
    })
    expect(crossCafe.statusCode).toBe(200)
    expect(crossCafe.json()).toMatchObject({
      ok: false,
      message: 'This table does not exist in the database yet.'
    })

    const tenantlessSession = await app.inject({
      method: 'POST',
      payload: {
        orderIdentity: {
          name: 'No Tenant Guest',
          phone: '9000000312'
        }
      },
      url: '/tables/phase-03-new-table/sessions'
    })

    expect(tenantlessSession.statusCode).toBe(404)
  })

  test('requires cafe, table, and session to match for restore and service requests', async () => {
    const fixture = await withIntegrationPool(createTwoCafeTenantFixture)
    const restored = await app.inject({
      method: 'POST',
      payload: {
        sessionId: fixture.cafeA.sessionId
      },
      url: '/c/phase-03-cafe-a/tables/phase-03-table/sessions/restore'
    })
    const crossRestore = await app.inject({
      method: 'POST',
      payload: {
        sessionId: fixture.cafeA.sessionId
      },
      url: '/c/phase-03-cafe-b/tables/phase-03-table/sessions/restore'
    })
    const crossServiceRequest = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: 'wrong cafe',
        requestType: 'assistance'
      },
      url: '/c/phase-03-cafe-b/tables/phase-03-table/service-requests'
    })

    expect(restored.statusCode).toBe(200)
    expect(restored.json()).toMatchObject({
      ok: true,
      session: {
        id: fixture.cafeA.sessionId
      }
    })
    expect(crossRestore.statusCode).toBe(404)
    expect(crossRestore.json()).toMatchObject({
      ok: false,
      error: {
        code: 'not_found'
      }
    })
    expect(crossServiceRequest.statusCode).toBe(200)
    expect(crossServiceRequest.json()).toMatchObject({
      ok: false,
      message: 'Your session is no longer active. Please refresh and try again.'
    })

    const tenantlessRestore = await app.inject({
      method: 'POST',
      payload: {
        sessionId: fixture.cafeA.sessionId
      },
      url: '/tables/phase-03-table/sessions/restore'
    })
    const tenantlessServiceRequest = await app.inject({
      method: 'POST',
      payload: {
        currentSessionId: fixture.cafeA.sessionId,
        note: 'missing cafe',
        requestType: 'assistance'
      },
      url: '/tables/phase-03-table/service-requests'
    })

    expect(tenantlessRestore.statusCode).toBe(404)
    expect(tenantlessServiceRequest.statusCode).toBe(404)
  })
})

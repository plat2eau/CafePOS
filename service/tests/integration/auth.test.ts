import type { FastifyInstance } from 'fastify'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { defaultCafeId } from '../../src/domains/tenancy/repository.js'
import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  testAdmin,
  testDatabaseUrl
} from './helpers.js'

type AdminSession = {
  accessToken: string
  refreshToken: string
}

type LoginResponseBody = {
  auth: {
    activeCafe: {
      id: string
      membershipStatus: string
      role: string
      slug: string
    } | null
    memberships: Array<{
      cafe: {
        id: string
        slug: string
      }
      membershipId: string
      role: string
      status: string
    }>
  }
  ok: true
  session: AdminSession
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

async function loginAdmin(app: FastifyInstance): Promise<LoginResponseBody> {
  const response = await app.inject({
    method: 'POST',
    payload: testAdmin,
    url: '/auth/admin/login'
  })

  expect(response.statusCode).toBe(200)
  const body = response.json() as LoginResponseBody
  expect(body.ok).toBe(true)

  return body
}

async function verifyAdminSession(app: FastifyInstance, session: AdminSession) {
  return app.inject({
    headers: adminHeaders(session.accessToken),
    method: 'GET',
    url: '/auth/admin/me'
  })
}

async function withAuthSetupPool<T>(callback: (pool: pg.Pool) => Promise<T>): Promise<T> {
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

async function resetTestAdminMemberships() {
  await withAuthSetupPool(async (pool) => {
    const user = await pool.query<{ id: string }>(
      'select id from public.admin_users where email = $1 limit 1',
      [testAdmin.email]
    )
    const userId = user.rows[0]?.id

    if (!userId) {
      throw new Error('Seeded test admin is missing.')
    }

    await pool.query(`
      delete from public.cafes
      where slug in (
        'auth-second-cafe',
        'auth-inactive-cafe',
        'auth-owner-cafe',
        'auth-staff-cafe'
      )
    `)
    await pool.query('delete from public.cafe_memberships where user_id = $1', [userId])
    await pool.query(
      `
        insert into public.cafe_memberships (cafe_id, user_id, role, status)
        values ($1, $2, 'admin', 'active')
      `,
      [defaultCafeId, userId]
    )
  })
}

async function addTestAdminCafeMembership(input: {
  role: 'owner' | 'admin' | 'staff'
  slug: string
  status?: 'active' | 'deactivated' | 'invited'
}) {
  await withAuthSetupPool(async (pool) => {
    const cafe = await pool.query<{ id: string }>(
      `
        insert into public.cafes (slug, name, status)
        values ($1, $2, 'active')
        on conflict (slug) do update
        set name = excluded.name,
            status = excluded.status,
            updated_at = now()
        returning id
      `,
      [input.slug, input.slug.replaceAll('-', ' ')]
    )
    const user = await pool.query<{ id: string }>(
      'select id from public.admin_users where email = $1 limit 1',
      [testAdmin.email]
    )

    await pool.query(
      `
        insert into public.cafe_memberships (cafe_id, user_id, role, status)
        values ($1, $2, $3, $4)
        on conflict (cafe_id, user_id) do update
        set role = excluded.role,
            status = excluded.status,
            updated_at = now()
      `,
      [cafe.rows[0].id, user.rows[0].id, input.role, input.status ?? 'active']
    )
  })
}

async function deactivateDefaultTestAdminMembership() {
  await withAuthSetupPool(async (pool) => {
    const user = await pool.query<{ id: string }>(
      'select id from public.admin_users where email = $1 limit 1',
      [testAdmin.email]
    )

    await pool.query(
      `
        update public.cafe_memberships
        set status = 'deactivated',
            updated_at = now()
        where cafe_id = $1
          and user_id = $2
      `,
      [defaultCafeId, user.rows[0].id]
    )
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
    await resetTestAdminMemberships()
  })

  test('returns the active cafe membership for a one-cafe admin login', async () => {
    const body = await loginAdmin(app)

    expect(body.auth.memberships).toEqual([
      expect.objectContaining({
        cafe: expect.objectContaining({
          id: defaultCafeId,
          slug: 'default'
        }),
        role: 'admin',
        status: 'active'
      })
    ])
    expect(body.auth.activeCafe).toEqual(
      expect.objectContaining({
        id: defaultCafeId,
        membershipStatus: 'active',
        role: 'admin',
        slug: 'default'
      })
    )
  })

  test('keeps cafe membership context on session reload and refresh', async () => {
    const login = await loginAdmin(app)
    const me = await app.inject({
      headers: adminHeaders(login.session.accessToken),
      method: 'GET',
      url: '/auth/admin/me'
    })
    const refresh = await app.inject({
      method: 'POST',
      payload: {
        refreshToken: login.session.refreshToken
      },
      url: '/auth/admin/refresh'
    })
    const refreshBody = refresh.json()
    const cafeContext = await app.inject({
      headers: adminHeaders(refreshBody.session.accessToken),
      method: 'GET',
      url: '/auth/admin/cafe-context'
    })

    expect(me.statusCode).toBe(200)
    expect(me.json().auth.activeCafe).toEqual(
      expect.objectContaining({
        id: defaultCafeId,
        role: 'admin',
        slug: 'default'
      })
    )
    expect(refresh.statusCode).toBe(200)
    expect(refreshBody.auth.memberships).toEqual([
      expect.objectContaining({
        cafe: expect.objectContaining({ id: defaultCafeId }),
        role: 'admin',
        status: 'active'
      })
    ])
    expect(cafeContext.statusCode).toBe(200)
    expect(cafeContext.json().cafe).toEqual(
      expect.objectContaining({
        cafeId: defaultCafeId,
        role: 'admin',
        userId: login.auth.userId
      })
    )
  })

  test('returns all active memberships and no automatic cafe for multi-cafe admins', async () => {
    await addTestAdminCafeMembership({
      role: 'owner',
      slug: 'auth-second-cafe'
    })

    const body = await loginAdmin(app)

    expect(body.auth.memberships).toHaveLength(2)
    expect(body.auth.memberships.map((membership) => membership.cafe.slug).sort()).toEqual([
      'auth-second-cafe',
      'default'
    ])
    expect(body.auth.memberships).toContainEqual(
      expect.objectContaining({
        cafe: expect.objectContaining({ slug: 'auth-second-cafe' }),
        role: 'owner',
        status: 'active'
      })
    )
    expect(body.auth.activeCafe).toBeNull()
  })

  test('excludes inactive memberships from admin login context', async () => {
    await deactivateDefaultTestAdminMembership()
    await addTestAdminCafeMembership({
      role: 'staff',
      slug: 'auth-inactive-cafe',
      status: 'deactivated'
    })

    const body = await loginAdmin(app)

    expect(body.auth.memberships).toEqual([])
    expect(body.auth.activeCafe).toBeNull()
  })

  test('resolves cafe request context from active membership selection', async () => {
    await addTestAdminCafeMembership({
      role: 'owner',
      slug: 'auth-second-cafe'
    })
    const login = await loginAdmin(app)
    const secondCafe = login.auth.memberships.find(
      (membership) => membership.cafe.slug === 'auth-second-cafe'
    )

    expect(secondCafe).toBeTruthy()

    const selected = await app.inject({
      headers: {
        ...adminHeaders(login.session.accessToken),
        'x-cafepos-cafe-id': secondCafe?.cafe.id ?? ''
      },
      method: 'GET',
      url: '/auth/admin/cafe-context'
    })
    const missing = await app.inject({
      headers: adminHeaders(login.session.accessToken),
      method: 'GET',
      url: '/auth/admin/cafe-context'
    })
    const forbidden = await app.inject({
      headers: {
        ...adminHeaders(login.session.accessToken),
        'x-cafepos-cafe-id': '22222222-2222-4222-8222-222222222222'
      },
      method: 'GET',
      url: '/auth/admin/cafe-context'
    })

    expect(selected.statusCode).toBe(200)
    expect(selected.json().cafe).toEqual(
      expect.objectContaining({
        cafeId: secondCafe?.cafe.id,
        role: 'owner',
        userId: login.auth.userId
      })
    )
    expect(missing.statusCode).toBe(400)
    expect(forbidden.statusCode).toBe(403)
  })

  test('enforces owner and owner/admin cafe role guards', async () => {
    await addTestAdminCafeMembership({
      role: 'owner',
      slug: 'auth-owner-cafe'
    })
    await addTestAdminCafeMembership({
      role: 'staff',
      slug: 'auth-staff-cafe'
    })
    const login = await loginAdmin(app)
    const ownerCafe = login.auth.memberships.find(
      (membership) => membership.cafe.slug === 'auth-owner-cafe'
    )
    const staffCafe = login.auth.memberships.find(
      (membership) => membership.cafe.slug === 'auth-staff-cafe'
    )
    const ownerHeaders = {
      ...adminHeaders(login.session.accessToken),
      'x-cafepos-cafe-id': ownerCafe?.cafe.id ?? ''
    }
    const staffHeaders = {
      ...adminHeaders(login.session.accessToken),
      'x-cafepos-cafe-id': staffCafe?.cafe.id ?? ''
    }
    const adminHeadersForDefault = {
      ...adminHeaders(login.session.accessToken),
      'x-cafepos-cafe-id': defaultCafeId
    }

    expect(
      (
        await app.inject({
          headers: ownerHeaders,
          method: 'GET',
          url: '/auth/admin/cafe-context/owner'
        })
      ).statusCode
    ).toBe(200)
    expect(
      (
        await app.inject({
          headers: adminHeadersForDefault,
          method: 'GET',
          url: '/auth/admin/cafe-context/owner'
        })
      ).statusCode
    ).toBe(403)
    expect(
      (
        await app.inject({
          headers: adminHeadersForDefault,
          method: 'GET',
          url: '/auth/admin/cafe-context/owner-admin'
        })
      ).statusCode
    ).toBe(200)
    expect(
      (
        await app.inject({
          headers: staffHeaders,
          method: 'GET',
          url: '/auth/admin/cafe-context/owner-admin'
        })
      ).statusCode
    ).toBe(403)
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

  test('refreshes one admin session without revoking another active session or immediate previous access', async () => {
    const firstSession = await loginAdminSession(app)
    const secondSession = await loginAdminSession(app)
    const refresh = await app.inject({
      method: 'POST',
      payload: {
        refreshToken: secondSession.refreshToken
      },
      url: '/auth/admin/refresh'
    })

    expect(refresh.statusCode).toBe(200)
    expect((await verifyAdminSession(app, firstSession)).statusCode).toBe(200)
    expect(
      (
        await verifyAdminSession(app, {
          accessToken: refresh.json().session.accessToken,
          refreshToken: secondSession.refreshToken
        })
      ).statusCode
    ).toBe(200)
    expect((await verifyAdminSession(app, secondSession)).statusCode).toBe(200)
  })
})

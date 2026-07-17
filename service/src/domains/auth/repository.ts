import type {
  AdminAuthContext,
  AdminLoginRequest,
  AdminLoginResponse,
  AdminRefreshSessionResponse,
  AdminRole,
  AdminVerifySessionResponse
} from '@cafepos/backend-contract'
import type pg from 'pg'

import { hashPassword, verifyPassword } from './passwords.js'
import { createSessionToken, hashSessionToken } from './tokens.js'

type AdminUserRow = {
  id: string
  email: string
  password_hash: string
  password_salt: string
  role: AdminRole
  display_name: string | null
  created_at: Date
}

type SessionAuthRow = {
  id: string
  user_id: string
  email: string
  role: AdminRole
  display_name: string | null
  created_at: Date
}

export type CreateAdminUserInput = {
  email: string
  password: string
  role: AdminRole
  displayName: string | null
}

const accessTokenTtlMs = 15 * 60 * 1000
const refreshTokenTtlMs = 8 * 60 * 60 * 1000

function toAuthContext(row: SessionAuthRow | AdminUserRow): AdminAuthContext {
  const userId = 'user_id' in row ? row.user_id : row.id

  return {
    userId,
    email: row.email,
    profile: {
      user_id: userId,
      role: row.role,
      display_name: row.display_name,
      created_at: row.created_at.toISOString()
    }
  }
}

async function createSession(
  client: pg.Pool | pg.PoolClient,
  user: AdminUserRow | SessionAuthRow
): Promise<AdminLoginResponse['session']> {
  const accessToken = createSessionToken()
  const refreshToken = createSessionToken()
  const now = Date.now()

  await client.query(
    `
      insert into public.admin_sessions (
        user_id,
        access_token_hash,
        refresh_token_hash,
        access_expires_at,
        refresh_expires_at
      )
      values ($1, $2, $3, $4, $5)
    `,
    [
      'user_id' in user ? user.user_id : user.id,
      hashSessionToken(accessToken),
      hashSessionToken(refreshToken),
      new Date(now + accessTokenTtlMs),
      new Date(now + refreshTokenTtlMs)
    ]
  )

  return {
    accessToken,
    refreshToken
  }
}

export async function createAdminUser(
  pool: pg.Pool,
  input: CreateAdminUserInput
): Promise<AdminAuthContext> {
  const email = input.email.trim().toLowerCase()
  const { hash, salt } = await hashPassword(input.password)
  const result = await pool.query<AdminUserRow>(
    `
      insert into public.admin_users (
        email,
        password_hash,
        password_salt,
        role,
        display_name
      )
      values ($1, $2, $3, $4, $5)
      on conflict (email) do update
      set
        password_hash = excluded.password_hash,
        password_salt = excluded.password_salt,
        role = excluded.role,
        display_name = excluded.display_name,
        is_active = true,
        updated_at = now()
      returning id, email, password_hash, password_salt, role, display_name, created_at
    `,
    [email, hash, salt, input.role, input.displayName]
  )

  return toAuthContext(result.rows[0])
}

export async function loginAdmin(
  pool: pg.Pool,
  input: AdminLoginRequest
): Promise<AdminLoginResponse | null> {
  const email = input.email.trim().toLowerCase()
  const result = await pool.query<AdminUserRow>(
    `
      select id, email, password_hash, password_salt, role, display_name, created_at
      from public.admin_users
      where email = $1
        and is_active = true
      limit 1
    `,
    [email]
  )
  const user = result.rows[0]

  if (!user) {
    await verifyPassword(input.password, 'A'.repeat(86), 'invalid-salt')
    return null
  }

  const isValidPassword = await verifyPassword(input.password, user.password_hash, user.password_salt)

  if (!isValidPassword) {
    return null
  }

  const session = await createSession(pool, user)

  return {
    ok: true,
    auth: toAuthContext(user),
    session
  }
}

export async function verifyAdminAccessToken(
  pool: pg.Pool,
  accessToken: string
): Promise<AdminVerifySessionResponse | null> {
  const result = await pool.query<SessionAuthRow>(
    `
      select
        sessions.id,
        sessions.user_id,
        users.email,
        users.role,
        users.display_name,
        users.created_at
      from public.admin_sessions as sessions
      join public.admin_users as users on users.id = sessions.user_id
      where sessions.access_token_hash = $1
        and sessions.revoked_at is null
        and sessions.access_expires_at > now()
        and users.is_active = true
      limit 1
    `,
    [hashSessionToken(accessToken)]
  )
  const session = result.rows[0]

  if (!session) {
    return null
  }

  await pool.query('update public.admin_sessions set last_used_at = now() where id = $1', [session.id])

  return {
    ok: true,
    auth: toAuthContext(session)
  }
}

export async function refreshAdminSession(
  pool: pg.Pool,
  refreshToken: string
): Promise<AdminRefreshSessionResponse | null> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const result = await client.query<SessionAuthRow>(
      `
        select
          sessions.id,
          sessions.user_id,
          users.email,
          users.role,
          users.display_name,
          users.created_at
        from public.admin_sessions as sessions
        join public.admin_users as users on users.id = sessions.user_id
        where sessions.refresh_token_hash = $1
          and sessions.revoked_at is null
          and sessions.refresh_expires_at > now()
          and users.is_active = true
        limit 1
        for update of sessions
      `,
      [hashSessionToken(refreshToken)]
    )
    const session = result.rows[0]

    if (!session) {
      await client.query('rollback')
      return null
    }

    await client.query('update public.admin_sessions set revoked_at = now() where id = $1', [
      session.id
    ])
    const nextSession = await createSession(client, session)
    await client.query('commit')

    return {
      ok: true,
      auth: toAuthContext(session),
      session: nextSession
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function revokeAdminSession(
  pool: pg.Pool,
  input: { accessToken?: string; refreshToken?: string }
): Promise<void> {
  const tokenHashes = [input.accessToken, input.refreshToken]
    .filter((token): token is string => Boolean(token))
    .map(hashSessionToken)

  if (tokenHashes.length === 0) {
    return
  }

  await pool.query(
    `
      update public.admin_sessions
      set revoked_at = now()
      where access_token_hash = any($1::text[])
        or refresh_token_hash = any($1::text[])
    `,
    [tokenHashes]
  )
}

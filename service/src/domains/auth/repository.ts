import type {
  AdminAuthContext,
  AdminLoginRequest,
  AdminLoginResponse,
  AdminProfileUpdateRequest,
  AdminProfileUpdateResponse,
  AdminRefreshSessionResponse,
  AdminVerifySessionResponse
} from '@cafepos/backend-contract'
import type pg from 'pg'

import { withActiveCafeMemberships } from './memberships.js'
import { hashPassword, verifyPassword } from './passwords.js'
import { createSessionToken, hashSessionToken } from './tokens.js'

type AdminUserRow = {
  id: string
  email: string
  password_hash: string
  password_salt: string
  display_name: string | null
  avatar_url: string | null
  created_at: Date
}

type SessionAuthRow = {
  id: string
  user_id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  created_at: Date
  last_used_at: Date | null
  access_expires_at: Date
  access_token_hash?: string
  previous_access_token_hash?: string | null
  previous_access_expires_at?: Date | null
}

export type CreateAdminUserInput = { email: string; password: string; displayName: string | null }
const accessTokenTtlMs = 15 * 60 * 1000
const refreshTokenTtlMs = 3 * 24 * 60 * 60 * 1000
const previousAccessTokenGraceMs = 2 * 60 * 1000
const lastUsedAtUpdateIntervalMs = 60 * 1000
const authCacheTtlMs = 30 * 1000

const accessTokenCache = new Map<
  string,
  {
    auth: AdminAuthContext
    expiresAt: number
    sessionId: string
  }
>()

function toAuthContext(row: SessionAuthRow | AdminUserRow): AdminAuthContext {
  const userId = 'user_id' in row ? row.user_id : row.id

  return {
    userId,
    email: row.email,
    profile: {
      user_id: userId,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      created_at: row.created_at.toISOString()
    }
  }
}

function toNullable(value: string | null | undefined) {
  const trimmed = value?.trim() ?? ''

  return trimmed.length > 0 ? trimmed : null
}

export function clearUserAuthCache(userId: string) {
  for (const [tokenHash, cached] of accessTokenCache) {
    if (cached.auth.userId === userId) {
      accessTokenCache.delete(tokenHash)
    }
  }
}

export function clearCafeAuthCache(cafeId: string) {
  for (const [tokenHash, cached] of accessTokenCache) {
    const hasCafeMembership = (cached.auth.memberships ?? []).some(
      (membership) => membership.cafe.id === cafeId
    )

    if (cached.auth.activeCafe?.id === cafeId || hasCafeMembership) {
      accessTokenCache.delete(tokenHash)
    }
  }
}

function logDbTiming(_traceId: string | undefined, _label: string, _startedAt: number) {
  return undefined
}

async function timedQuery<T>(traceId: string | undefined, label: string, query: Promise<T>): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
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

export async function createAdminUser(pool: pg.Pool, input: CreateAdminUserInput): Promise<AdminAuthContext> {
  const email = input.email.trim().toLowerCase()
  const { hash, salt } = await hashPassword(input.password)
  const client = await pool.connect()

  try {
    await client.query('begin')
    const userResult = await client.query<AdminUserRow>(
      `
        insert into public.admin_users (
          email,
          password_hash,
          password_salt,
          display_name
        )
        values ($1, $2, $3, $4)
        on conflict (email) do update
        set
          password_hash = excluded.password_hash,
          password_salt = excluded.password_salt,
          display_name = excluded.display_name,
          is_active = true,
          updated_at = now()
        returning id, email, password_hash, password_salt, display_name, avatar_url, created_at
      `,
      [email, hash, salt, input.displayName]
    )
    const user = userResult.rows[0]
    await client.query('commit')

    return toAuthContext(user)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function loginAdmin(pool: pg.Pool, input: AdminLoginRequest): Promise<AdminLoginResponse | null> {
  const email = input.email.trim().toLowerCase()
  const result = await pool.query<AdminUserRow>(
    `
      select
        users.id,
        users.email,
        users.password_hash,
        users.password_salt,
        users.display_name,
        users.avatar_url,
        users.created_at
      from public.admin_users as users
      where users.email = $1
        and users.is_active = true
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

  return {
    ok: true,
    auth: await withActiveCafeMemberships(pool, toAuthContext(user)),
    session: await createSession(pool, user)
  }
}

export async function verifyAdminAccessToken(
  pool: pg.Pool,
  accessToken: string,
  traceId?: string
): Promise<AdminVerifySessionResponse | null> {
  const accessTokenHash = hashSessionToken(accessToken)
  const cached = accessTokenCache.get(accessTokenHash)

  if (cached && cached.expiresAt > Date.now()) {
    return {
      ok: true,
      auth: cached.auth
    }
  }

  const connectStartedAt = performance.now()
  const client = await pool.connect()
  logDbTiming(traceId, 'verifyAdminAccessToken pool.connect', connectStartedAt)

  try {
    const result = await timedQuery(
      traceId,
      'verifyAdminAccessToken select admin session',
      client.query<SessionAuthRow>(
      `
        select
          sessions.id,
          sessions.user_id,
          users.email,
          users.display_name,
          users.avatar_url,
          users.created_at,
          sessions.last_used_at,
          case
            when sessions.access_token_hash = $1 then sessions.access_expires_at
            else sessions.previous_access_expires_at
          end as access_expires_at
        from public.admin_sessions as sessions
        join public.admin_users as users on users.id = sessions.user_id
        where (
            (
              sessions.access_token_hash = $1
              and sessions.access_expires_at > now()
            )
            or (
              sessions.previous_access_token_hash = $1
              and sessions.previous_access_expires_at > now()
            )
          )
          and sessions.revoked_at is null
          and users.is_active = true
        limit 1
      `,
        [accessTokenHash]
      )
    )
    const session = result.rows[0]

    if (!session) {
      return null
    }

    const shouldUpdateLastUsedAt =
      !session.last_used_at ||
      Date.now() - session.last_used_at.getTime() >= lastUsedAtUpdateIntervalMs

    if (shouldUpdateLastUsedAt) {
      await timedQuery(
        traceId,
        'verifyAdminAccessToken update last_used_at',
        client.query('update public.admin_sessions set last_used_at = now(), refresh_expires_at = $2 where id = $1', [
          session.id,
          new Date(Date.now() + refreshTokenTtlMs)
        ])
      )
    }

    const auth = await withActiveCafeMemberships(client, toAuthContext(session))
    accessTokenCache.set(accessTokenHash, {
      auth,
      expiresAt: Math.min(Date.now() + authCacheTtlMs, session.access_expires_at.getTime()),
      sessionId: session.id
    })

    return {
      ok: true,
      auth
    }
  } finally {
    client.release()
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
          users.display_name,
          users.avatar_url,
          users.created_at,
          sessions.last_used_at,
          sessions.access_expires_at,
          sessions.access_token_hash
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

    const accessToken = createSessionToken()
    const accessTokenHash = hashSessionToken(accessToken)
    const refreshExpiresAt = new Date(Date.now() + refreshTokenTtlMs)
    const previousAccessExpiresAt = new Date(Date.now() + previousAccessTokenGraceMs)

    if (session.access_token_hash) {
      accessTokenCache.delete(session.access_token_hash)
    }

    await client.query(
      `update public.admin_sessions
       set
         previous_access_token_hash = access_token_hash,
         previous_access_expires_at = $5,
         access_token_hash = $2,
         access_expires_at = $3,
         refresh_expires_at = $4,
         last_used_at = now()
       where id = $1`,
      [
        session.id,
        accessTokenHash,
        new Date(Date.now() + accessTokenTtlMs),
        refreshExpiresAt,
        previousAccessExpiresAt
      ]
    )
    await client.query('commit')

    return {
      ok: true,
      auth: await withActiveCafeMemberships(client, toAuthContext(session)),
      session: { accessToken, refreshToken }
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function updateAdminProfile(
  pool: pg.Pool,
  userId: string,
  input: AdminProfileUpdateRequest
): Promise<AdminProfileUpdateResponse | { ok: false; code: 'email_taken' | 'invalid_password'; message: string }> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const userResult = await client.query<AdminUserRow>(
      `
        select
          id,
          email,
          password_hash,
          password_salt,
          display_name,
          avatar_url,
          created_at
        from public.admin_users
        where id = $1
          and is_active = true
        limit 1
        for update
      `,
      [userId]
    )
    const user = userResult.rows[0]

    if (!user) {
      await client.query('rollback')
      return { ok: false, code: 'invalid_password', message: 'Admin account is unavailable.' }
    }

    const nextEmail = input.email.trim().toLowerCase()
    const emailChanged = nextEmail !== user.email
    const hasProtectedChange = Boolean(input.newPassword)

    if (hasProtectedChange) {
      const hasValidPassword =
        input.currentPassword &&
        await verifyPassword(input.currentPassword, user.password_hash, user.password_salt)

      if (!hasValidPassword) {
        await client.query('rollback')
        return { ok: false, code: 'invalid_password', message: 'Current password is incorrect.' }
      }
    }

    if (emailChanged) {
      const existingEmail = await client.query<{ id: string }>(
        'select id from public.admin_users where email = $1 and id <> $2 limit 1',
        [nextEmail, userId]
      )

      if (existingEmail.rows[0]) {
        await client.query('rollback')
        return { ok: false, code: 'email_taken', message: 'That email is already in use.' }
      }
    }

    const password = input.newPassword ? await hashPassword(input.newPassword) : null
    const updated = await client.query<AdminUserRow>(
      `
        update public.admin_users
        set
          email = $2,
          display_name = $3,
          avatar_url = $4,
          password_hash = coalesce($5, password_hash),
          password_salt = coalesce($6, password_salt),
          updated_at = now()
        where id = $1
        returning id, email, password_hash, password_salt, display_name, avatar_url, created_at
      `,
      [
        userId,
        nextEmail,
        toNullable(input.displayName),
        toNullable(input.avatarUrl),
        password?.hash ?? null,
        password?.salt ?? null
      ]
    )

    await client.query('commit')
    clearUserAuthCache(userId)

    return {
      ok: true,
      auth: await withActiveCafeMemberships(pool, toAuthContext(updated.rows[0]))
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

  for (const tokenHash of tokenHashes) {
    accessTokenCache.delete(tokenHash)
  }

  await pool.query(
    `
      update public.admin_sessions
      set revoked_at = now()
      where access_token_hash = any($1::text[])
        or previous_access_token_hash = any($1::text[])
        or refresh_token_hash = any($1::text[])
    `,
    [tokenHashes]
  )
}

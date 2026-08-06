import 'server-only'

import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  clearAdminAuthCookies,
  getAdminCookieOptions,
  refreshTokenCookieName,
  resolveSelectedCafe,
  type AdminAuthContext
} from '@/lib/admin-auth'
import { apiError, backendApiError } from '@/lib/api-errors'
import { loadAdminContextFromServiceTokens } from '@/lib/backend/http/admin-auth'
import { BackendHttpError } from '@/lib/backend/http/client'

type AdminApiSession = {
  auth: AdminAuthContext
  applyCookies: (response: NextResponse) => NextResponse
}

type AdminApiErrorFallback = {
  code: string
  context: string
  message: string
}

async function loadAdminApiSession(): Promise<AdminApiSession | null> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value

  if (!accessToken || !refreshToken) {
    if (accessToken || refreshToken) {
      await clearAdminAuthCookies()
    }

    return null
  }

  const result = await loadAdminContextFromServiceTokens({ accessToken, refreshToken })

  if (!result.auth) {
    await clearAdminAuthCookies()
    return null
  }

  const refreshedSession = result.refreshedSession
  const auth = {
    ...result.auth,
    activeCafe: resolveSelectedCafe(result.auth, activeCafeId)
  }

  if (refreshedSession) {
    await setRefreshedSessionCookies(refreshedSession.accessToken, refreshedSession.refreshToken)
  }

  return {
    auth,
    applyCookies(response) {
      if (!refreshedSession) {
        return response
      }

      const options = getAdminCookieOptions()
      response.cookies.set(accessTokenCookieName, refreshedSession.accessToken, options)
      response.cookies.set(refreshTokenCookieName, refreshedSession.refreshToken, options)
      return response
    }
  }
}

async function setRefreshedSessionCookies(accessToken: string, refreshToken: string) {
  const cookieStore = await cookies()
  const options = getAdminCookieOptions()

  cookieStore.set(accessTokenCookieName, accessToken, options)
  cookieStore.set(refreshTokenCookieName, refreshToken, options)
}

export async function withAdminApiSession(
  load: (session: AdminApiSession) => Promise<NextResponse>,
  fallback: AdminApiErrorFallback
) {
  const session = await loadAdminApiSession()

  if (!session) {
    return apiError('Admin session is invalid or expired.', 401, { code: 'unauthorized' })
  }

  try {
    return session.applyCookies(await load(session))
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 401) {
      await clearAdminAuthCookies()
    }

    return backendApiError(error, fallback)
  }
}

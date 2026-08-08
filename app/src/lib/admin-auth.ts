import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  accessTokenCookieName,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-session-cookies'
import { BackendHttpError } from '@/lib/backend/http/client'
import {
  activeCafeCookieName,
  getCachedAdminSessionContext,
  resolveSelectedCafe,
  type AdminAuthContext
} from '@/lib/admin-session-context'

export { accessTokenCookieName, getAdminCookieOptions, refreshTokenCookieName }
export { activeCafeCookieName, resolveSelectedCafe, type AdminAuthContext }

export async function setAdminAuthCookies(accessToken: string, refreshToken: string) {
  const cookieStore = await cookies()
  const options = getAdminCookieOptions()

  cookieStore.set(accessTokenCookieName, accessToken, options)
  cookieStore.set(refreshTokenCookieName, refreshToken, options)
}

export async function clearAdminAuthCookies() {
  const cookieStore = await cookies()

  cookieStore.delete(accessTokenCookieName)
  cookieStore.delete(refreshTokenCookieName)
  cookieStore.delete(activeCafeCookieName)

  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith('sb-') || cookie.name.toLowerCase().includes('supabase')) {
      cookieStore.delete(cookie.name)
    }
  }
}

export async function setActiveCafeCookie(cafeId: string) {
  const cookieStore = await cookies()

  cookieStore.set(activeCafeCookieName, cafeId, getAdminCookieOptions())
}

export async function hasAdminAccessTokenCookie() {
  const cookieStore = await cookies()

  return Boolean(cookieStore.get(accessTokenCookieName)?.value)
}

type GetAdminAuthContextOptions = {
  persistRefreshedSession?: boolean
  clearInvalidSession?: boolean
}

export async function getAdminAuthContext(
  options: GetAdminAuthContextOptions = {}
): Promise<AdminAuthContext | null> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value

  if (!accessToken || !refreshToken) {
    if (options.clearInvalidSession && (accessToken || refreshToken)) {
      await clearAdminAuthCookies()
    }

    return null
  }

  const session = await getCachedAdminSessionContext()

  if (!session) {
    if (options.clearInvalidSession) {
      await clearAdminAuthCookies()
    }

    return null
  }

  if (
    options.persistRefreshedSession &&
    (session.accessToken !== accessToken || session.refreshToken !== refreshToken)
  ) {
    try {
      await setAdminAuthCookies(session.accessToken, session.refreshToken)
    } catch {
      // Server components can use the refreshed auth context for this render, but cannot write cookies.
    }
  }

  return session.auth
}

export async function requireAdminAuth() {
  const auth = await getAdminAuthContext({
    clearInvalidSession: true,
    persistRefreshedSession: true
  })

  if (!auth) {
    redirect('/admin/login?error=unauthorized')
  }

  return auth
}

export async function requireActiveAdminCafe() {
  const auth = await requireAdminAuth()

  if (!auth.activeCafe) {
    redirect('/admin/cafe')
  }

  return {
    ...auth,
    activeCafe: auth.activeCafe
  }
}

export async function withAdminAuthRedirect<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch (error) {
    await redirectIfAdminAuthError(error)

    throw error
  }
}

export async function redirectIfAdminAuthError(error: unknown): Promise<void> {
  if (error instanceof BackendHttpError && error.status === 401) {
    await clearAdminAuthCookies()
    redirect('/admin/login?error=unauthorized')
  }
}

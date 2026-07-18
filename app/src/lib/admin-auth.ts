import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { loadAdminContextFromServiceTokens } from '@/lib/backend/http/admin-auth'
import type { Database } from '@/lib/database.types'

export const accessTokenCookieName = 'cafepos-admin-access-token'
export const refreshTokenCookieName = 'cafepos-admin-refresh-token'

type StaffProfile = Database['public']['Tables']['staff_profiles']['Row']

export type AdminAuthContext = {
  userId: string
  email: string | null
  profile: StaffProfile
}

export function getAdminCookieOptions() {
  const serviceUrl = process.env.BACKEND_SERVICE_URL ?? ''
  const isLocalService =
    serviceUrl.includes('localhost') || serviceUrl.includes('127.0.0.1')

  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production' && !isLocalService,
    path: '/',
    maxAge: 60 * 60 * 8
  }
}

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

  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith('sb-') || cookie.name.toLowerCase().includes('supabase')) {
      cookieStore.delete(cookie.name)
    }
  }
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

  const { auth, refreshedSession } = await loadAdminContextFromServiceTokens({
    accessToken,
    refreshToken
  })

  if (!auth) {
    if (options.clearInvalidSession) {
      await clearAdminAuthCookies()
    }

    return null
  }

  if (
    options.persistRefreshedSession &&
    refreshedSession &&
    (refreshedSession.accessToken !== accessToken || refreshedSession.refreshToken !== refreshToken)
  ) {
    await setAdminAuthCookies(refreshedSession.accessToken, refreshedSession.refreshToken)
  }

  return auth
}

export async function requireAdminAuth() {
  const auth = await getAdminAuthContext()

  if (!auth) {
    redirect('/admin/login?error=unauthorized')
  }

  return auth
}

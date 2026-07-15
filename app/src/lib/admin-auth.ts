import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { loadAdminContextFromTokens } from '@/lib/backend/supabase/auth'
import type { Database } from '@/lib/database.types'

const accessTokenCookieName = 'cafepos-admin-access-token'
const refreshTokenCookieName = 'cafepos-admin-refresh-token'

type StaffProfile = Database['public']['Tables']['staff_profiles']['Row']

export type AdminAuthContext = {
  userId: string
  email: string | null
  profile: StaffProfile
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8
  }
}

export async function setAdminAuthCookies(accessToken: string, refreshToken: string) {
  const cookieStore = await cookies()
  const options = getCookieOptions()

  cookieStore.set(accessTokenCookieName, accessToken, options)
  cookieStore.set(refreshTokenCookieName, refreshToken, options)
}

export async function clearAdminAuthCookies() {
  const cookieStore = await cookies()

  cookieStore.delete(accessTokenCookieName)
  cookieStore.delete(refreshTokenCookieName)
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
    return null
  }

  const { auth, refreshedSession } = await loadAdminContextFromTokens({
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

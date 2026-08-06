import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  accessTokenCookieName,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-session-cookies'
import { BackendHttpError } from '@/lib/backend/http/client'
import { loadAdminContextFromServiceTokens } from '@/lib/backend/http/admin-auth'
import type { CafeMembershipSummary, SelectedCafeSummary } from '@cafepos/backend-contract'

export { accessTokenCookieName, getAdminCookieOptions, refreshTokenCookieName }

export const activeCafeCookieName = 'cafepos-admin-active-cafe-id'

export type AdminAuthContext = {
  userId: string
  email: string | null
  profile: {
    user_id: string
    display_name: string | null
    avatar_url: string | null
    created_at: string
  }
  memberships?: CafeMembershipSummary[]
  activeCafe?: SelectedCafeSummary | null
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
  cookieStore.delete(activeCafeCookieName)

  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith('sb-') || cookie.name.toLowerCase().includes('supabase')) {
      cookieStore.delete(cookie.name)
    }
  }
}

export function resolveSelectedCafe(
  auth: AdminAuthContext,
  activeCafeId: string | undefined
): SelectedCafeSummary | null {
  const memberships = auth.memberships ?? []
  const matchingMembership = activeCafeId
    ? memberships.find(
        (membership) => membership.cafe.id === activeCafeId && membership.status === 'active'
      )
    : null

  if (matchingMembership) {
    return {
      ...matchingMembership.cafe,
      membershipId: matchingMembership.membershipId,
      role: matchingMembership.role,
      membershipStatus: matchingMembership.status
    }
  }

  return auth.activeCafe ?? null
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
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value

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
    try {
      await setAdminAuthCookies(refreshedSession.accessToken, refreshedSession.refreshToken)
    } catch {
      // Server components can use the refreshed auth context for this render, but cannot write cookies.
    }
  }

  return {
    ...auth,
    activeCafe: resolveSelectedCafe(auth, activeCafeId)
  }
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

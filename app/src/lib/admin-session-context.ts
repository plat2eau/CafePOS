import 'server-only'

import { cookies } from 'next/headers'
import { cache } from 'react'
import type { CafeMembershipSummary, SelectedCafeSummary } from '@cafepos/backend-contract'
import {
  accessTokenCookieName,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-session-cookies'
import { loadAdminContextFromServiceTokens } from '@/lib/backend/http/admin-auth'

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

export type AdminSessionContext = {
  accessToken: string
  auth: AdminAuthContext
  refreshToken: string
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

export const getCachedAdminSessionContext = cache(async (): Promise<AdminSessionContext | null> => {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value

  if (!accessToken || !refreshToken) {
    return null
  }

  const result = await loadAdminContextFromServiceTokens({
    accessToken,
    refreshToken
  })

  if (!result.auth) {
    return null
  }

  if (result.refreshedSession) {
    const options = getAdminCookieOptions()

    try {
      cookieStore.set(accessTokenCookieName, result.refreshedSession.accessToken, options)
      cookieStore.set(refreshTokenCookieName, result.refreshedSession.refreshToken, options)
    } catch {
      // Server components can use the refreshed token for this render, but cannot write cookies.
    }
  }

  return {
    accessToken: result.refreshedSession?.accessToken ?? accessToken,
    auth: {
      ...result.auth,
      activeCafe: resolveSelectedCafe(result.auth, activeCafeId)
    },
    refreshToken: result.refreshedSession?.refreshToken ?? refreshToken
  }
})

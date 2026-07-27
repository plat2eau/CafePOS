import { NextResponse } from 'next/server'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  clearAdminAuthCookies,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { BackendHttpError, createBackendHttpClient } from '@/lib/backend/http/client'
import { buildBackendWebSocketUrl } from '@/lib/backend/live-url'

export async function POST() {
  const cookieStore = await import('next/headers').then(({ cookies }) => cookies())
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const cafeId = cookieStore.get(activeCafeCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value

  if (!accessToken || !refreshToken) {
    return apiError('Admin session is required.', 401, { code: 'unauthorized' })
  }

  const client = createBackendHttpClient()

  try {
    const ticket = await client.createAdminLiveTicket(accessToken, { cafeId })
    const response = NextResponse.json({
      ok: true,
      expiresAt: ticket.expiresAt,
      url: buildBackendWebSocketUrl('/live/admin', ticket.ticket)
    })

    return response
  } catch (error) {
    if (!(error instanceof BackendHttpError) || error.status !== 401) {
      if (error instanceof BackendHttpError) {
        return apiError(error.message, error.status, { code: error.code })
      }

      throw error
    }
  }

  try {
    const refreshed = await client.refreshAdminSession({ refreshToken })
    const ticket = await client.createAdminLiveTicket(refreshed.session.accessToken, { cafeId })
    const response = NextResponse.json({
      ok: true,
      expiresAt: ticket.expiresAt,
      url: buildBackendWebSocketUrl('/live/admin', ticket.ticket)
    })
    const cookieOptions = getAdminCookieOptions()

    response.cookies.set(accessTokenCookieName, refreshed.session.accessToken, cookieOptions)
    response.cookies.set(refreshTokenCookieName, refreshed.session.refreshToken, cookieOptions)

    return response
  } catch (error) {
    if (error instanceof BackendHttpError && [400, 401].includes(error.status)) {
      await clearAdminAuthCookies()
      return apiError('Admin session is invalid or expired.', 401, { code: 'unauthorized' })
    }

    if (error instanceof BackendHttpError) {
      return apiError(error.message, error.status, { code: error.code })
    }

    throw error
  }
}

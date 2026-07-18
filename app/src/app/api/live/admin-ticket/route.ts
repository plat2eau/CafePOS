import { NextResponse } from 'next/server'
import {
  accessTokenCookieName,
  clearAdminAuthCookies,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { loadAdminContextFromServiceTokens } from '@/lib/backend/http/admin-auth'
import { BackendHttpError, createBackendHttpClient } from '@/lib/backend/http/client'

function buildWebSocketUrl(path: string, ticket: string) {
  const serviceUrl = process.env.BACKEND_SERVICE_URL

  if (!serviceUrl) {
    throw new Error('Missing environment variable: BACKEND_SERVICE_URL')
  }

  const url = new URL(path, serviceUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('ticket', ticket)

  return url.toString()
}

export async function POST() {
  const cookieStore = await import('next/headers').then(({ cookies }) => cookies())
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value

  if (!accessToken || !refreshToken) {
    return apiError('Admin session is required.', 401, { code: 'unauthorized' })
  }

  const { auth, refreshedSession } = await loadAdminContextFromServiceTokens({
    accessToken,
    refreshToken
  })

  if (!auth) {
    await clearAdminAuthCookies()
    return apiError('Admin session is invalid or expired.', 401, { code: 'unauthorized' })
  }

  const sessionAccessToken = refreshedSession?.accessToken ?? accessToken

  try {
    const ticket = await createBackendHttpClient().createAdminLiveTicket(sessionAccessToken)
    const response = NextResponse.json({
      ok: true,
      expiresAt: ticket.expiresAt,
      url: buildWebSocketUrl('/live/admin', ticket.ticket)
    })

    if (refreshedSession) {
      const cookieOptions = getAdminCookieOptions()
      response.cookies.set(accessTokenCookieName, refreshedSession.accessToken, cookieOptions)
      response.cookies.set(refreshTokenCookieName, refreshedSession.refreshToken, cookieOptions)
    }

    return response
  } catch (error) {
    if (error instanceof BackendHttpError) {
      return apiError(error.message, error.status, { code: error.code })
    }

    throw error
  }
}


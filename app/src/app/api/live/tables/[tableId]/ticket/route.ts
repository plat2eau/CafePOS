import { NextResponse } from 'next/server'
import { accessTokenCookieName, activeCafeCookieName } from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { BackendHttpError, createBackendHttpClient } from '@/lib/backend/http/client'
import { buildBackendWebSocketUrl } from '@/lib/backend/live-url'
import { getTableSessionCookieName } from '@/lib/table-session'

type RouteProps = {
  params: Promise<{
    tableId: string
  }>
}

export async function POST(request: Request, { params }: RouteProps) {
  const { tableId } = await params
  const cafeSlug = new URL(request.url).searchParams.get('cafeSlug')?.trim()

  if (!cafeSlug) {
    return apiError('Cafe slug is required.', 400, { code: 'bad_request' })
  }

  const cookieStore = await import('next/headers').then(({ cookies }) => cookies())
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const cafeId = cookieStore.get(activeCafeCookieName)?.value
  const sessionId = cookieStore.get(getTableSessionCookieName(tableId, cafeSlug))?.value

  try {
    const ticket = await createBackendHttpClient().createTableLiveTicket({
      accessToken,
      cafeId,
      sessionId,
      tableId
    })

    return NextResponse.json({
      ok: true,
      expiresAt: ticket.expiresAt,
      url: buildBackendWebSocketUrl(`/live/tables/${encodeURIComponent(tableId)}`, ticket.ticket)
    })
  } catch (error) {
    if (error instanceof BackendHttpError) {
      return apiError(error.message, error.status, { code: error.code })
    }

    throw error
  }
}

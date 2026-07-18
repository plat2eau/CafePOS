import { NextResponse } from 'next/server'
import { accessTokenCookieName } from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { BackendHttpError, createBackendHttpClient } from '@/lib/backend/http/client'
import { buildBackendWebSocketUrl } from '@/lib/backend/live-url'
import { getTableSessionCookieName } from '@/lib/table-session'

type RouteProps = {
  params: Promise<{
    tableId: string
  }>
}

export async function POST(_request: Request, { params }: RouteProps) {
  const { tableId } = await params
  const cookieStore = await import('next/headers').then(({ cookies }) => cookies())
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const sessionId = cookieStore.get(getTableSessionCookieName(tableId))?.value

  try {
    const ticket = await createBackendHttpClient().createTableLiveTicket({
      accessToken,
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

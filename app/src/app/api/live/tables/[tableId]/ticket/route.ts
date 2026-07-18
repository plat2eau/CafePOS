import { NextResponse } from 'next/server'
import { accessTokenCookieName } from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { BackendHttpError, createBackendHttpClient } from '@/lib/backend/http/client'
import { getTableSessionCookieName } from '@/lib/table-session'

type RouteProps = {
  params: Promise<{
    tableId: string
  }>
}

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
      url: buildWebSocketUrl(`/live/tables/${encodeURIComponent(tableId)}`, ticket.ticket)
    })
  } catch (error) {
    if (error instanceof BackendHttpError) {
      return apiError(error.message, error.status, { code: error.code })
    }

    throw error
  }
}


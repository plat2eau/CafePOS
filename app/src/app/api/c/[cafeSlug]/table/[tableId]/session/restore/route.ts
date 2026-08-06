import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { apiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieName,
  getTableSessionCookieOptions,
  serializeTableOrderIdentityCookie
} from '@/lib/table-session'

type RouteContext = {
  params: Promise<{
    cafeSlug: string
    tableId: string
  }>
}

export async function POST(request: Request, context: RouteContext) {
  const { cafeSlug, tableId } = await context.params
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null
  const sessionId = body?.sessionId?.trim()

  if (!sessionId) {
    return apiError('Missing session id.', 400, { code: 'session_id_required' })
  }

  const result = await backend.tableSessions.restoreSession({
    cafeSlug,
    tableId,
    sessionId
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  const cookieStore = await cookies()
  const cookieOptions = getTableSessionCookieOptions()
  const { session } = result

  cookieStore.set(getTableSessionCookieName(tableId, cafeSlug), session.id, cookieOptions)

  if (session.guest_phone && /^\d{10}$/.test(session.guest_phone.trim())) {
    cookieStore.set(
      getTableOrderIdentityCookieName(tableId, cafeSlug),
      serializeTableOrderIdentityCookie({
        name: session.guest_name,
        phone: session.guest_phone.trim()
      }),
      cookieOptions
    )
  }

  return NextResponse.json({ ok: true })
}

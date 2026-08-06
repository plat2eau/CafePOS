import { NextResponse } from 'next/server'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { isKotPayload } from '@/lib/kot-print'
import { createKotToken } from '@/lib/kot-print-server'

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  if (!auth.activeCafe) {
    return apiError('Active cafe selection is required.', 400, { code: 'active_cafe_required' })
  }

  const body = (await request.json().catch(() => null)) as { payload?: unknown } | null

  if (!body || !isKotPayload(body.payload)) {
    return apiError('Invalid KOT payload.', 400, { code: 'invalid_kot_payload' })
  }

  const token = createKotToken(body.payload, { cafeId: auth.activeCafe.id })
  const kotUrl = new URL('/print/kot', request.url)
  kotUrl.searchParams.set('token', token)

  return NextResponse.json({
    token,
    kotUrl: kotUrl.toString()
  })
}

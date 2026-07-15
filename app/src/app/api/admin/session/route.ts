import { NextResponse } from 'next/server'
import {
  clearAdminAuthCookies,
  getAdminAuthContext,
  setAdminAuthCookies
} from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type SessionRequestBody = {
  accessToken?: string
  refreshToken?: string
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as SessionRequestBody | null
  const accessToken = body?.accessToken?.trim()
  const refreshToken = body?.refreshToken?.trim()

  if (!accessToken || !refreshToken) {
    return apiError('Missing auth session tokens.', 400, { code: 'missing_auth_tokens' })
  }

  const result = await backend.auth.verifySession({
    accessToken,
    refreshToken
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  await setAdminAuthCookies(accessToken, refreshToken)

  return NextResponse.json({
    ok: true
  })
}

export async function DELETE() {
  await clearAdminAuthCookies()

  return NextResponse.json({
    ok: true
  })
}

export async function GET() {
  const auth = await getAdminAuthContext({
    persistRefreshedSession: true,
    clearInvalidSession: true
  })

  if (!auth) {
    return NextResponse.json(
      {
        authenticated: false
      },
      { status: 401 }
    )
  }

  return NextResponse.json({
    authenticated: true,
    role: auth.profile.role,
    displayName: auth.profile.display_name,
    email: auth.email
  })
}

import { NextResponse } from 'next/server'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  clearAdminAuthCookies,
  getAdminCookieOptions,
  getAdminAuthContext,
  refreshTokenCookieName
} from '@/lib/admin-auth'
import { apiError } from '@/lib/api-errors'

type SessionRequestBody = {
  email?: string
  password?: string
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as SessionRequestBody | null
  const email = body?.email?.trim()
  const password = body?.password

  if (!email || !password) {
    return apiError('Missing admin credentials.', 400, { code: 'missing_admin_credentials' })
  }

  const { BackendHttpError, createBackendHttpClient } = await import('@/lib/backend/http/client')
  const client = createBackendHttpClient()

  try {
    const result = await client.loginAdmin({
      email,
      password
    })
    const activeCafe = result.auth.activeCafe
    const response = NextResponse.json({
      ok: true,
      redirectPath: activeCafe ? '/admin/orders' : '/admin/cafe'
    })
    const cookieOptions = getAdminCookieOptions()

    response.cookies.set(accessTokenCookieName, result.session.accessToken, cookieOptions)
    response.cookies.set(refreshTokenCookieName, result.session.refreshToken, cookieOptions)
    if (activeCafe) {
      response.cookies.set(activeCafeCookieName, activeCafe.id, cookieOptions)
    } else {
      response.cookies.delete(activeCafeCookieName)
    }

    return response
  } catch (error) {
    if (error instanceof BackendHttpError) {
      return apiError(error.message, error.status, {
        code: error.code
      })
    }

    throw error
  }
}

export async function DELETE() {
  const cookieStore = await import('next/headers').then(({ cookies }) => cookies())
  const accessToken = cookieStore.get('cafepos-admin-access-token')?.value
  const refreshToken = cookieStore.get('cafepos-admin-refresh-token')?.value

  if (accessToken || refreshToken) {
    const { createBackendHttpClient } = await import('@/lib/backend/http/client')
    await createBackendHttpClient()
      .logoutAdmin({
        accessToken,
        refreshToken
      })
      .catch(() => undefined)
  }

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
    role: auth.activeCafe?.role ?? null,
    activeCafe: auth.activeCafe,
    memberships: auth.memberships ?? [],
    displayName: auth.profile.display_name,
    email: auth.email
  })
}

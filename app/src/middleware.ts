import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  accessTokenCookieName,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-session-cookies'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get(accessTokenCookieName)?.value
  const refreshToken = request.cookies.get(refreshTokenCookieName)?.value
  const hasAdminSession = Boolean(accessToken && refreshToken)

  if (pathname.startsWith('/admin') && pathname !== '/admin/login' && !hasAdminSession) {
    const loginUrl = new URL('/admin/login', request.url)
    loginUrl.searchParams.set('error', 'unauthorized')
    return NextResponse.redirect(loginUrl)
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-cafepos-pathname', pathname)

  const response = NextResponse.next({
    request: {
      headers: requestHeaders
    }
  })

  if (hasAdminSession && accessToken && refreshToken && pathname !== '/admin/login') {
    const cookieOptions = getAdminCookieOptions()

    response.cookies.set(accessTokenCookieName, accessToken, cookieOptions)
    response.cookies.set(refreshTokenCookieName, refreshToken, cookieOptions)
  }

  return response
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*', '/api/live/admin-ticket']
}

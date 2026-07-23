export const accessTokenCookieName = 'cafepos-admin-access-token'
export const refreshTokenCookieName = 'cafepos-admin-refresh-token'

export const adminSessionMaxAgeSeconds = 60 * 60 * 24 * 3

export function getAdminCookieOptions() {
  const serviceUrl = process.env.BACKEND_SERVICE_URL ?? ''
  const isLocalService =
    serviceUrl.includes('localhost') || serviceUrl.includes('127.0.0.1')

  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production' && !isLocalService,
    path: '/',
    maxAge: adminSessionMaxAgeSeconds
  }
}

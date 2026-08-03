import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { accessTokenCookieName, activeCafeCookieName } from '@/lib/admin-auth'
import { apiError, backendApiError, unauthorizedApiError } from '@/lib/api-errors'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value
  const backendServiceUrl = process.env.BACKEND_SERVICE_URL

  if (!accessToken) {
    return unauthorizedApiError()
  }

  if (!backendServiceUrl) {
    return apiError('Backend service URL is not configured.', 500, {
      code: 'backend_service_not_configured'
    })
  }

  try {
    const upstreamResponse = await fetch(new URL('/admin/media/images', backendServiceUrl), {
      body: await request.formData(),
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(activeCafeId ? { 'x-cafepos-cafe-id': activeCafeId } : {})
      },
      method: 'POST'
    })
    const payload = await upstreamResponse.json().catch(() => null)

    if (!upstreamResponse.ok) {
      return NextResponse.json(payload, { status: upstreamResponse.status })
    }

    return NextResponse.json(payload)
  } catch (error) {
    return backendApiError(error, {
      code: 'media_upload_proxy_failed',
      context: 'admin-media-upload-proxy',
      message: 'Image upload could not reach the backend service.'
    })
  }
}

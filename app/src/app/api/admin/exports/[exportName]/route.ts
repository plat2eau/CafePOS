import { NextResponse } from 'next/server'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  getAdminAuthContext
} from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { cookies } from 'next/headers'

const allowedExports = new Set(['orders.csv', 'purchases.csv', 'tabs.csv'])

type RouteContext = {
  params: Promise<{
    exportName: string
  }>
}

export async function GET(request: Request, context: RouteContext) {
  const { exportName } = await context.params

  if (!allowedExports.has(exportName)) {
    return apiError('Unknown export.', 404, { code: 'export_not_found' })
  }

  const auth = await getAdminAuthContext({
    clearInvalidSession: true,
    persistRefreshedSession: true
  })

  if (!auth) {
    return unauthorizedApiError()
  }

  if (!auth.activeCafe) {
    return apiError('Active cafe selection is required.', 400, { code: 'active_cafe_required' })
  }

  const backendServiceUrl = process.env.BACKEND_SERVICE_URL

  if (!backendServiceUrl) {
    return apiError('Backend service is not configured.', 500, { code: 'backend_not_configured' })
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value ?? auth.activeCafe.id

  if (!accessToken) {
    return unauthorizedApiError()
  }

  const exportUrl = new URL(`/admin/exports/${exportName}`, backendServiceUrl)
  const requestUrl = new URL(request.url)

  for (const param of ['from', 'to', 'timezone']) {
    const value = requestUrl.searchParams.get(param)

    if (value) {
      exportUrl.searchParams.set(param, value)
    }
  }

  const response = await fetch(exportUrl, {
    headers: {
      authorization: `Bearer ${accessToken}`,
      'x-cafepos-cafe-id': activeCafeId
    }
  })

  if (!response.ok) {
    return apiError('Export failed.', response.status, { code: 'export_failed' })
  }

  return new Response(response.body, {
    headers: {
      'content-disposition': `attachment; filename="${exportName}"`,
      'content-type': response.headers.get('content-type') ?? 'text/csv; charset=utf-8'
    },
    status: response.status
  })
}

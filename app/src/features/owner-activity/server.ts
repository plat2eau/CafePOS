import 'server-only'

import { cookies } from 'next/headers'
import { accessTokenCookieName } from '@/lib/admin-auth'
import type { OwnerActivityPage } from './types'

export type OwnerActivityResult =
  | {
      ok: true
      page: OwnerActivityPage
    }
  | {
      ok: false
      message: string
      status?: number
    }

export async function getOwnerActivity(input: {
  activeCafeId: string
  cursor?: string | null
  limit?: number
}): Promise<OwnerActivityResult> {
  const backendServiceUrl = process.env.BACKEND_SERVICE_URL

  if (!backendServiceUrl) {
    return {
      ok: false,
      message: 'Backend service is not configured.'
    }
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value

  if (!accessToken) {
    return {
      ok: false,
      message: 'Admin session is required.',
      status: 401
    }
  }

  const url = new URL('/admin/audit-logs', backendServiceUrl)
  url.searchParams.set('limit', String(input.limit ?? 25))

  if (input.cursor) {
    url.searchParams.set('cursor', input.cursor)
  }

  const response = await fetch(url, {
    cache: 'no-store',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'x-cafepos-cafe-id': input.activeCafeId
    }
  }).catch(() => null)

  if (!response) {
    return {
      ok: false,
      message: 'Owner activity could not reach the backend service.'
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      message: 'Owner activity could not be loaded.',
      status: response.status
    }
  }

  const payload = (await response.json()) as Partial<OwnerActivityPage>

  return {
    ok: true,
    page: {
      events: Array.isArray(payload.events) ? payload.events : [],
      nextCursor: typeof payload.nextCursor === 'string' ? payload.nextCursor : null
    }
  }
}

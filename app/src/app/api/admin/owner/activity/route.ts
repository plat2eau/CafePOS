import { NextResponse } from 'next/server'
import { apiError } from '@/lib/api-errors'
import { activeCafeCookieName, requireAdminAuth } from '@/lib/admin-auth'
import { getOwnerActivity } from '@/features/owner-activity/server'
import { cookies } from 'next/headers'

export async function GET(request: Request) {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role !== 'owner') {
    return apiError('Owner access is required.', 403, {
      code: 'owner_required',
      context: 'admin.owner.activity'
    })
  }

  const cookieStore = await cookies()
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value ?? auth.activeCafe.id
  const searchParams = new URL(request.url).searchParams
  const limit = Number(searchParams.get('limit') ?? 25)
  const activity = await getOwnerActivity({
    activeCafeId,
    cursor: searchParams.get('cursor'),
    limit: Number.isInteger(limit) && limit > 0 ? limit : 25
  })

  if (!activity.ok) {
    return apiError(activity.message, activity.status ?? 500, {
      code: 'activity_load_failed',
      context: 'admin.owner.activity'
    })
  }

  return NextResponse.json(activity.page)
}

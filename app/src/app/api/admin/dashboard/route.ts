import { NextResponse } from 'next/server'
import { withAdminApiSession } from '@/lib/admin-api-session'
import { backend } from '@/lib/backend'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const fromTimestamp = searchParams.get('from')
  const toTimestamp = searchParams.get('to')
  const timezone = searchParams.get('timezone')?.trim() || 'Asia/Kolkata'

  return withAdminApiSession(
    async () => NextResponse.json(
      await backend.admin.getDashboard({ fromTimestamp, toTimestamp, timezone })
    ),
    {
      message: 'Could not load admin dashboard data.',
      code: 'admin_dashboard_load_failed',
      context: 'admin.dashboard.get'
    }
  )
}

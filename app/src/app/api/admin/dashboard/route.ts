import { NextResponse } from 'next/server'
import { backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const fromTimestamp = searchParams.get('from')
  const toTimestamp = searchParams.get('to')
  const timezone = searchParams.get('timezone')?.trim() || 'Asia/Kolkata'

  try {
    const data = await backend.admin.getDashboard({ fromTimestamp, toTimestamp, timezone })
    return NextResponse.json(data)
  } catch (error) {
    return backendApiError(error, {
      message: 'Could not load admin dashboard data.',
      code: 'admin_dashboard_load_failed',
      context: 'admin.dashboard.get'
    })
  }
}

import { NextResponse } from 'next/server'
import { withAdminApiSession } from '@/lib/admin-api-session'
import { backend } from '@/lib/backend'

export async function GET() {
  return withAdminApiSession(
    async () => NextResponse.json(await backend.admin.getOverview()),
    {
      message: 'Could not load admin overview data.',
      code: 'admin_overview_load_failed',
      context: 'admin.overview.get'
    }
  )
}

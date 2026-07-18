import { NextResponse } from 'next/server'
import { backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

export async function GET() {
  try {
    const data = await backend.admin.getOverview()
    return NextResponse.json(data)
  } catch (error) {
    return backendApiError(error, {
      message: 'Could not load admin overview data.',
      code: 'admin_overview_load_failed',
      context: 'admin.overview.get'
    })
  }
}

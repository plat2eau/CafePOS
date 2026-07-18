import { NextResponse } from 'next/server'
import { apiError, backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    tabId: string
  }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { tabId } = await context.params

  try {
    const data = await backend.tabs.getTabDetail(tabId)

    if (!data) {
      return apiError('Tab account not found.', 404, { code: 'tab_not_found' })
    }

    return NextResponse.json(data)
  } catch (error) {
    return backendApiError(error, {
      message: 'Could not load tab account.',
      code: 'tab_detail_load_failed',
      context: 'admin.tabs.detail.get'
    })
  }
}

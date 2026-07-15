import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    outCheckId: string
  }>
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { outCheckId } = await context.params
  const body = (await request.json().catch(() => null)) as { tabAccountId?: string } | null
  const tabAccountId = body?.tabAccountId?.trim()

  if (!tabAccountId) {
    return apiError('Choose a tab account.', 400, { code: 'tab_account_required' })
  }

  const result = await backend.outChecks.transferOutCheckToTab({
    outCheckId,
    tabAccountId
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/sessions')
  revalidatePath('/admin/tabs')
  revalidatePath('/api/admin/overview')

  return NextResponse.json({
    ok: true,
    message: 'Out check transferred to tab.'
  })
}

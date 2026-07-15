import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    orderId: string
    itemId: string
  }>
}

type ItemMutationAction = 'decrement' | 'remove'

function revalidateAdminOrderPaths(tableId: string | null) {
  revalidatePath('/admin/sessions')
  revalidatePath('/api/admin/overview')

  if (!tableId) {
    return
  }

  revalidatePath(`/admin/sessions/${tableId}`)
  revalidatePath(`/table/${tableId}`)
  revalidatePath(`/table/${tableId}/orders`)
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { orderId, itemId } = await context.params
  const body = (await request.json().catch(() => null)) as { action?: ItemMutationAction } | null
  const action = body?.action

  if (action !== 'decrement' && action !== 'remove') {
    return apiError('Invalid item action.', 400, { code: 'invalid_item_action' })
  }

  const result = await backend.orders.updateItem({
    orderId,
    itemId,
    action
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidateAdminOrderPaths(result.tableId)

  return NextResponse.json({
    ok: true,
    message: result.message
  })
}

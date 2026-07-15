import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type PurchaseItemRouteContext = {
  params: Promise<{
    itemId: string
  }>
}

export async function PATCH(request: Request, context: PurchaseItemRouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { itemId } = await context.params
  const body = (await request.json().catch(() => null)) as
    | {
        isActive?: boolean
      }
    | null

  if (typeof body?.isActive !== 'boolean') {
    return apiError('Choose whether this item is active.', 400, { code: 'purchase_item_active_required' })
  }

  const result = await backend.purchases.updatePurchaseItemStatus({
    itemId,
    isActive: body.isActive
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/purchases')

  return NextResponse.json({
    ok: true,
    purchaseItem: result.purchaseItem,
    message: result.purchaseItem.is_active ? 'Purchase item reactivated.' : 'Purchase item deactivated.'
  })
}

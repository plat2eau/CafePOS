import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const body = (await request.json().catch(() => null)) as
    | {
        name?: string
      }
    | null

  const name = body?.name?.trim() ?? ''

  if (!name) {
    return apiError('Enter an item name.', 400, { code: 'purchase_item_name_required' })
  }

  const result = await backend.purchases.createPurchaseItem({ name })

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
    message: 'Purchase item added.'
  })
}

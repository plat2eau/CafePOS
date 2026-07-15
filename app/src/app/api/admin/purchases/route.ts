import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import {
  normalizeAdminPurchasePayload,
  type RequestedPurchasePayload
} from '@/lib/admin-purchase-write'

export async function GET() {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  try {
    return NextResponse.json(await backend.purchases.getPurchasesData())
  } catch (error) {
    return apiError('Could not load purchases.', 500, {
      code: 'purchases_load_failed',
      context: 'admin.purchases.get',
      cause: error
    })
  }
}

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const body = (await request.json().catch(() => null)) as RequestedPurchasePayload | null
  const [vendors, purchaseItems] = await Promise.all([
    backend.purchases.getVendors(),
    backend.purchases.getPurchaseItems()
  ])
  const normalized = await normalizeAdminPurchasePayload(body, {
    vendors,
    purchaseItems
  })

  if (!normalized.ok) {
    return normalized.response
  }

  const result = await backend.purchases.createPurchase({
    payload: normalized.payload,
    createdBy: auth.userId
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
    purchaseId: result.purchaseId,
    message: 'Purchase saved.'
  })
}

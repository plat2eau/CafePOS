import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { apiError, backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import {
  normalizeAdminPurchasePayload,
  type RequestedPurchasePayload
} from '@/lib/admin-purchase-write'

type PurchaseRouteContext = {
  params: Promise<{
    purchaseId: string
  }>
}

export async function PATCH(request: Request, context: PurchaseRouteContext) {
  const { purchaseId } = await context.params
  const body = (await request.json().catch(() => null)) as RequestedPurchasePayload | null
  let vendors
  let purchaseItems

  try {
    ;[vendors, purchaseItems] = await Promise.all([
      backend.purchases.getVendors(),
      backend.purchases.getPurchaseItems()
    ])
  } catch (error) {
    return backendApiError(error, {
      message: 'Could not load purchase reference data.',
      code: 'purchase_reference_data_load_failed',
      context: 'admin.purchases.reference-data'
    })
  }

  const normalized = await normalizeAdminPurchasePayload(body, {
    vendors,
    purchaseItems
  })

  if (!normalized.ok) {
    return normalized.response
  }

  const result = await backend.purchases.updatePurchase({
    purchaseId,
    payload: normalized.payload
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
    purchaseId,
    message: 'Purchase updated.'
  })
}

export async function DELETE(_request: Request, context: PurchaseRouteContext) {
  const { purchaseId } = await context.params
  const result = await backend.purchases.deletePurchase({ purchaseId })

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
    purchaseId,
    message: 'Purchase removed.'
  })
}

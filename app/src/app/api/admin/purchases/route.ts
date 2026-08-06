import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { withAdminApiSession } from '@/lib/admin-api-session'
import { apiError, backendApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import { parsePurchasePaginationParams } from '@/features/purchases/pagination'
import {
  normalizeAdminPurchasePayload,
  type RequestedPurchasePayload
} from '@/lib/admin-purchase-write'

export async function GET(request: Request) {
  const searchParams = Object.fromEntries(new URL(request.url).searchParams)

  return withAdminApiSession(
    async () =>
      NextResponse.json(
        await backend.purchases.getPurchasesData(parsePurchasePaginationParams(searchParams))
      ),
    {
      message: 'Could not load purchases.',
      code: 'purchases_load_failed',
      context: 'admin.purchases.get'
    }
  )
}

export async function POST(request: Request) {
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

  const result = await backend.purchases.createPurchase({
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
    purchaseId: result.purchaseId,
    message: 'Purchase saved.'
  })
}

import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type RequestedOrderItem = {
  itemId?: string
  quantity?: number
  portion?: string
}

type RequestedCustomItem = {
  name?: string
  unitPriceCents?: number
  quantity?: number
}

function normalizePhone(value: string) {
  return value.trim()
}

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const body = (await request.json().catch(() => null)) as
    | {
        orderType?: 'table' | 'out'
        tableId?: string
        outCheckId?: string
        customerName?: string
        customerPhone?: string
        items?: RequestedOrderItem[]
        customItems?: RequestedCustomItem[]
        note?: string
      }
    | null

  const orderType = body?.orderType === 'out' ? 'out' : 'table'
  const tableId = body?.tableId?.trim()
  const requestedOutCheckId = body?.outCheckId?.trim()
  const customerName = body?.customerName?.trim() ?? ''
  const customerPhone = normalizePhone(body?.customerPhone ?? '')
  const note = body?.note?.trim() || null
  const requestedItems = Array.isArray(body?.items)
    ? body.items
        .map((item) => ({
          itemId: String(item?.itemId ?? '').trim(),
          quantity: Number(item?.quantity ?? 0),
          portion:
            item?.portion === 'half' || item?.portion === 'full'
              ? (item.portion as 'half' | 'full')
              : null
        }))
        .filter((item) => item.itemId && Number.isInteger(item.quantity) && item.quantity > 0)
    : []
  const requestedCustomItems = Array.isArray(body?.customItems)
    ? body.customItems
        .map((item) => ({
          name: String(item?.name ?? '').trim(),
          unitPriceCents: Number(item?.unitPriceCents ?? 0),
          quantity: Number(item?.quantity ?? 0)
        }))
        .filter(
          (item) =>
            item.name &&
            Number.isInteger(item.unitPriceCents) &&
            item.unitPriceCents > 0 &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0
        )
    : []

  if (orderType === 'table' && !tableId) {
    return apiError('Choose a table first.', 400, { code: 'table_required' })
  }

  if (orderType === 'out' && !requestedOutCheckId && !customerName) {
    return apiError('Enter a customer name for the out check.', 400, {
      code: 'customer_name_required'
    })
  }

  if (requestedItems.length === 0 && requestedCustomItems.length === 0) {
    return apiError('Add at least one item to the order.', 400, { code: 'order_items_required' })
  }

  const result = await backend.orders.createAdminOrder({
    orderType,
    tableId,
    outCheckId: requestedOutCheckId,
    customerName,
    customerPhone,
    items: requestedItems,
    customItems: requestedCustomItems,
    note
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  if (result.revalidateTableId) {
    revalidatePath(`/table/${result.revalidateTableId}`)
    revalidatePath(`/table/${result.revalidateTableId}/orders`)
    revalidatePath(`/admin/sessions/${result.revalidateTableId}`)
  }

  revalidatePath('/admin/sessions')
  revalidatePath('/api/admin/overview')

  return NextResponse.json({
    ok: true,
    outCheckId: result.outCheckId,
    message:
      orderType === 'out'
        ? result.createdOutCheck
          ? 'Out check created.'
          : 'Order added to out check.'
        : result.createdSession
          ? 'Admin order created and guest session started.'
          : 'Admin order created.'
  })
}

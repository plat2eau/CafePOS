import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import type { Database } from '@/lib/database.types'

type OrderStatus = Database['public']['Tables']['orders']['Row']['status']

type RouteContext = {
  params: Promise<{
    tableId: string
    orderId: string
  }>
}

const allowedOrderStatuses: OrderStatus[] = ['placed', 'preparing', 'served', 'cancelled']

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { tableId, orderId } = await context.params
  const body = (await request.json().catch(() => null)) as { status?: OrderStatus } | null
  const nextStatus = body?.status

  if (!nextStatus || !allowedOrderStatuses.includes(nextStatus)) {
    return apiError('Invalid order status.', 400, { code: 'invalid_order_status' })
  }

  const result = await backend.orders.updateStatus({
    tableId,
    orderId,
    nextStatus
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)
  revalidatePath('/api/admin/overview')

  return NextResponse.json({
    ok: true,
    status: nextStatus,
    message: 'Order status updated.'
  })
}

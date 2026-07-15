'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdminAuth } from '@/lib/admin-auth'
import { logApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'
import type { Database } from '@/lib/database.types'

type OrderStatus = Database['public']['Tables']['orders']['Row']['status']

const allowedOrderStatuses: OrderStatus[] = ['placed', 'preparing', 'served', 'cancelled']

function refreshAdminPaths(tableId: string) {
  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)
  revalidatePath('/api/admin/overview')
}

export async function updateOrderStatus(
  tableId: string,
  orderId: string,
  nextStatus: OrderStatus
) {
  await requireAdminAuth()

  if (!allowedOrderStatuses.includes(nextStatus)) {
    redirect(`/admin/sessions/${tableId}?error=invalid-status`)
  }

  const result = await backend.orders.updateStatus({
    tableId,
    orderId,
    nextStatus
  })

  if (!result.ok) {
    logApiError(result.context ?? 'admin.sessions.actions.updateOrderStatus', result.cause)
    if (result.code === 'order_not_found') {
      redirect(`/admin/sessions/${tableId}?error=order-not-found`)
    }

    redirect(`/admin/sessions/${tableId}?error=order-update-failed`)
  }

  refreshAdminPaths(tableId)
  redirect(`/admin/sessions/${tableId}?success=order-updated&refresh=${Date.now()}`)
}

export async function clearTableSession(tableId: string, sessionId: string) {
  await requireAdminAuth()

  const result = await backend.tableSessions.clearSession({
    tableId,
    sessionId
  })

  if (!result.ok) {
    logApiError(result.context ?? 'admin.sessions.actions.clearTableSession', result.cause)
    if (result.code === 'session_not_found') {
      redirect(`/admin/sessions/${tableId}?error=session-not-found`)
    }

    if (result.code === 'session_inactive') {
      redirect(`/admin/sessions/${tableId}?error=session-inactive`)
    }

    redirect(`/admin/sessions/${tableId}?error=clear-failed`)
  }

  refreshAdminPaths(tableId)
  redirect(`/admin/sessions/${tableId}?success=table-cleared`)
}

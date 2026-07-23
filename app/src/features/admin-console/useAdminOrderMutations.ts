import { useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import type { AdminOrder, AdminOverviewData } from '@/lib/admin-data'
import type {
  FlashState,
  OrderItemMutationAction,
  OrderStatus,
  RemoveOrderItemTarget
} from './types'

type UseAdminOrderMutationsOptions = {
  refreshOverview: () => Promise<AdminOverviewData | null>
  setOverview: (updater: (current: AdminOverviewData) => AdminOverviewData) => void
  setFlash: (flash: FlashState | null) => void
  onUnauthorized: () => void
}

export function useAdminOrderMutations({
  refreshOverview,
  setOverview,
  setFlash,
  onUnauthorized
}: UseAdminOrderMutationsOptions) {
  const [pendingStatusKey, setPendingStatusKey] = useState<string | null>(null)
  const [pendingOrderItemIds, setPendingOrderItemIds] = useState<string[]>([])
  const [removeOrderItemTarget, setRemoveOrderItemTarget] = useState<RemoveOrderItemTarget | null>(null)
  const isRemovingOrderItem = removeOrderItemTarget
    ? pendingOrderItemIds.includes(removeOrderItemTarget.itemId)
    : false

  function setOrderItemPending(itemId: string, isPending: boolean) {
    setPendingOrderItemIds((current) => {
      if (isPending) {
        return current.includes(itemId) ? current : [...current, itemId]
      }

      return current.filter((currentItemId) => currentItemId !== itemId)
    })
  }

  async function updateOrderStatus(
    tableId: string,
    orderId: string,
    nextStatus: OrderStatus
  ) {
    setFlash(null)
    setPendingStatusKey(`${orderId}:${nextStatus}`)

    const result = await apiFetch<{ message?: string; status?: OrderStatus }>(
      `/api/admin/tables/${tableId}/orders/${orderId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      },
      'Could not update the order status.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setPendingStatusKey(null)
      return
    }

    setOverview((current) => ({
      ...current,
      orders: current.orders.map((order) =>
        order.id === orderId
          ? {
            ...order,
            status: result.data?.status ?? nextStatus
          }
          : order
      )
    }))
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Order status updated.'
    })
    setPendingStatusKey(null)
  }

  async function mutateOrderItem(
    orderId: string,
    itemId: string,
    action: OrderItemMutationAction
  ) {
    setFlash(null)
    setOrderItemPending(itemId, true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/orders/${orderId}/items/${itemId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      },
      action === 'decrement'
        ? 'Could not update the order item.'
        : 'Could not remove the order item.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        setOrderItemPending(itemId, false)
        onUnauthorized()
        return false
      }

      setFlash({ tone: 'error', message: result.message })
      setOrderItemPending(itemId, false)
      return false
    }

    await refreshOverview()
    setFlash({
      tone: 'success',
      message:
        result.data?.message ??
        (action === 'decrement' ? 'Order item quantity updated.' : 'Order item removed.')
    })
    setOrderItemPending(itemId, false)
    return true
  }

  async function decrementOrderItem(orderId: string, itemId: string) {
    await mutateOrderItem(orderId, itemId, 'decrement')
  }

  async function confirmRemoveOrderItem() {
    if (!removeOrderItemTarget) {
      return
    }

    const { orderId, itemId } = removeOrderItemTarget
    const didRemove = await mutateOrderItem(orderId, itemId, 'remove')

    if (didRemove) {
      setRemoveOrderItemTarget(null)
    }
  }

  function requestRemoveOrderItem(order: AdminOrder, item: AdminOrder['items'][number]) {
    setRemoveOrderItemTarget({
      orderId: order.id,
      itemId: item.id,
      itemName: item.item_name,
      cancelsOrder: order.items.length === 1
    })
  }

  return {
    pendingStatusKey,
    pendingOrderItemIds,
    removeOrderItemTarget,
    isRemovingOrderItem,
    setRemoveOrderItemTarget,
    updateOrderStatus,
    decrementOrderItem,
    confirmRemoveOrderItem,
    requestRemoveOrderItem
  }
}


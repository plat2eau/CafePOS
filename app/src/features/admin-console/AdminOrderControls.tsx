import { Button } from '@/components/ui/button'
import { LoadingButton } from '@/components/ui/loading-button'
import type { AdminOrder } from '@/lib/admin-data'
import { orderStatuses } from './helpers'
import type { useAdminOrderMutations } from './useAdminOrderMutations'

type AdminOrderControlsProps = {
  orderMutations: ReturnType<typeof useAdminOrderMutations>
}

type AdminOrderItemActionsProps = AdminOrderControlsProps & {
  order: AdminOrder
  item: AdminOrder['items'][number]
}

export function AdminOrderItemActions({
  order,
  item,
  orderMutations
}: AdminOrderItemActionsProps) {
  const isPending = orderMutations.pendingOrderItemIds.includes(item.id)

  return (
    <>
      <LoadingButton
        variant="secondary"
        size="sm"
        type="button"
        loading={isPending}
        loadingLabel="-1"
        disabled={isPending}
        onClick={() => void orderMutations.decrementOrderItem(order.id, item.id)}
      >
        -1
      </LoadingButton>
      <Button
        variant="secondary"
        size="sm"
        type="button"
        disabled={isPending}
        onClick={() => orderMutations.requestRemoveOrderItem(order, item)}
      >
        Remove
      </Button>
    </>
  )
}

type AdminOrderStatusActionsProps = AdminOrderControlsProps & {
  order: AdminOrder
}

export function AdminOrderStatusActions({
  order,
  orderMutations
}: AdminOrderStatusActionsProps) {
  return (
    <div className="adminStatusActions">
      {orderStatuses.map((status) => {
        const isCurrentStatus = order.status === status
        const isPending = orderMutations.pendingStatusKey === `${order.id}:${status}`

        return (
          <div key={`${order.id}-${status}`}>
            <LoadingButton
              variant={isCurrentStatus ? 'default' : 'secondary'}
              size="form"
              className="md:w-auto"
              type="button"
              loading={isPending}
              loadingLabel={`Updating to ${status}...`}
              disabled={isCurrentStatus || Boolean(orderMutations.pendingStatusKey) || !order.table_id}
              onClick={() => {
                if (order.table_id) {
                  void orderMutations.updateOrderStatus(order.table_id, order.id, status)
                }
              }}
            >
              {status}
            </LoadingButton>
          </div>
        )
      })}
    </div>
  )
}


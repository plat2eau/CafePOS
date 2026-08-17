import { Button, ButtonSpinner } from '@/components/ui/button'
import { LoadingButton } from '@/components/ui/loading-button'
import { Check, ChefHat, ClipboardList, Trash2, X, type LucideIcon } from 'lucide-react'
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
        size="icon"
        className="size-9 rounded-md"
        type="button"
        title={`Remove ${item.item_name}`}
        aria-label={`Remove ${item.item_name} from order`}
        disabled={isPending}
        onClick={() => orderMutations.requestRemoveOrderItem(order, item)}
      >
        <Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />
      </Button>
    </>
  )
}

type AdminOrderStatusActionsProps = AdminOrderControlsProps & {
  order: AdminOrder
}

const statusLabels: Record<AdminOrder['status'], string> = {
  placed: 'Placed',
  preparing: 'Preparing',
  served: 'Served',
  cancelled: 'Cancelled'
}

const statusIcons: Record<AdminOrder['status'], LucideIcon> = {
  placed: ClipboardList,
  preparing: ChefHat,
  served: Check,
  cancelled: X
}

export function getOrderStatusLabel(order: AdminOrder, status: AdminOrder['status']) {
  return !order.table_id && status === 'served' ? 'Packed' : statusLabels[status]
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
        const label = getOrderStatusLabel(order, status)

        return (
          <div key={`${order.id}-${status}`}>
            <LoadingButton
              variant={isCurrentStatus ? 'default' : 'secondary'}
              size="form"
              className="md:w-auto"
              type="button"
              loading={isPending}
              loadingLabel={`Updating to ${label}...`}
              disabled={isCurrentStatus || Boolean(orderMutations.pendingStatusKey)}
              onClick={() => void orderMutations.updateOrderStatus(order.id, status)}
            >
              {label}
            </LoadingButton>
          </div>
        )
      })}
    </div>
  )
}

export function AdminOrderIconStatusActions({
  order,
  orderMutations
}: AdminOrderStatusActionsProps) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Order status actions">
      {orderStatuses.map((status) => {
        const isCurrentStatus = order.status === status
        const isPending = orderMutations.pendingStatusKey === `${order.id}:${status}`
        const label = getOrderStatusLabel(order, status)
        const Icon = statusIcons[status]
        const isCancelled = status === 'cancelled'

        return (
          <Button
            key={`${order.id}-${status}`}
            variant="secondary"
            size="icon"
            className={
              isCancelled
                ? isCurrentStatus
                  ? statusButtonClassName('bg-destructive text-destructive-foreground ring-destructive hover:bg-destructive hover:text-destructive-foreground')
                  : statusButtonClassName('bg-transparent text-destructive ring-destructive hover:bg-destructive hover:text-destructive-foreground')
                : isCurrentStatus
                  ? statusButtonClassName('bg-primary text-primary-foreground ring-primary hover:bg-primary hover:text-primary-foreground')
                  : statusButtonClassName('bg-transparent text-primary ring-primary hover:bg-accent hover:text-accent-foreground')
            }
            type="button"
            title={label}
            aria-label={`Set order ${order.id.slice(0, 8)} to ${label}`}
            aria-pressed={isCurrentStatus}
            disabled={isCurrentStatus || Boolean(orderMutations.pendingStatusKey)}
            data-loading={isPending ? 'true' : undefined}
            onClick={() => void orderMutations.updateOrderStatus(order.id, status)}
          >
            {isPending ? <ButtonSpinner /> : <Icon aria-hidden="true" className="size-4" strokeWidth={2.25} />}
          </Button>
        )
      })}
    </div>
  )
}

function statusButtonClassName(colors: string) {
  return [
    'size-9 rounded-full border border-transparent shadow-none ring-1 ring-inset',
    'transition-[background-color,border-color,color,box-shadow]',
    '[&_svg]:block [&_svg]:shrink-0',
    colors
  ].join(' ')
}

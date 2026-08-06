'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { Printer } from 'lucide-react'
import type { AdminOrder } from '@/lib/admin-data'
import {
  AdminOrderIconStatusActions,
  AdminOrderItemActions,
  getOrderStatusLabel
} from './AdminOrderControls'
import { formatOrderIdentity, formatTimestamp, toPrice } from './helpers'
import type { useAdminOrderMutations } from './useAdminOrderMutations'

type OrdersOperationsViewProps = {
  activeOrders: AdminOrder[]
  processedOrders: AdminOrder[]
  tableLabelById: Map<string, string>
  orderMutations: ReturnType<typeof useAdminOrderMutations>
  onAddOrder: () => void
  onOpenOrderKotDialog: (order: AdminOrder) => void
}

type OrderStatusFilter = AdminOrder['status'] | null

function FilterBadge({
  active,
  count,
  label,
  onClick
}: {
  active: boolean
  count: number
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={
        active
          ? 'inline-flex min-h-8 items-center gap-2 rounded-full border border-[rgb(var(--accent-rgb)/0.48)] bg-primary px-3 py-1 text-sm font-bold text-primary-foreground shadow-none transition-colors'
          : 'inline-flex min-h-8 items-center gap-2 rounded-full border border-[rgb(var(--accent-rgb)/0.34)] bg-[var(--card-bg-strong)] px-3 py-1 text-sm font-bold text-[var(--accent)] shadow-none transition-[background-color,border-color,color,transform] hover:-translate-y-0.5 hover:border-[rgb(var(--accent-rgb)/0.58)] hover:bg-[var(--accent-soft)] active:translate-y-0'
      }
      aria-pressed={active}
      onClick={onClick}
    >
      <span>{label}</span>
      <span className={active ? 'text-primary-foreground/80' : 'text-muted-foreground'}>{count}</span>
    </button>
  )
}

function OrderStatusFilters({
  filter,
  labelForStatus,
  onFilterChange,
  orders,
  statuses
}: {
  filter: OrderStatusFilter
  labelForStatus: (status: AdminOrder['status']) => string
  onFilterChange: (status: OrderStatusFilter) => void
  orders: AdminOrder[]
  statuses: AdminOrder['status'][]
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-2" aria-label="Filter orders by status">
      {statuses.map((status) => {
        const isActive = filter === status

        return (
          <FilterBadge
            key={status}
            active={isActive}
            count={orders.filter((order) => order.status === status).length}
            label={labelForStatus(status)}
            onClick={() => onFilterChange(isActive ? null : status)}
          />
        )
      })}
    </div>
  )
}

function OrdersSectionHeader({
  count,
  eyebrow,
  filters,
  title
}: {
  count: number
  eyebrow: string
  filters: ReactNode
  title: string
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {filters}
      </div>
      <StatusBadge>{count}</StatusBadge>
    </div>
  )
}

function OrderCard({
  order,
  orderMutations,
  onOpenOrderKotDialog,
  tableLabelById,
  visualState
}: {
  order: AdminOrder
  orderMutations: ReturnType<typeof useAdminOrderMutations>
  onOpenOrderKotDialog: (order: AdminOrder) => void
  tableLabelById: Map<string, string>
  visualState: 'active' | 'processed'
}) {
  const sourceLabel = order.table_id ? tableLabelById.get(order.table_id) ?? 'Table' : 'Out order'
  const isCancelled = order.status === 'cancelled'
  const cardToneClassName =
    visualState === 'active'
      ? 'border-[rgb(var(--accent-rgb)/0.42)] bg-[linear-gradient(135deg,rgb(var(--accent-rgb)/0.08),transparent_58%),var(--card-bg)] ring-1 ring-inset ring-[rgb(var(--accent-rgb)/0.16)]'
      : isCancelled
        ? 'border-destructive bg-[var(--card-bg-strong)]'
        : 'border-border bg-[var(--card-bg-strong)]'
  const contentToneClassName = visualState === 'processed'
    ? 'adminProcessedOrderContent grayscale-[0.82] saturate-[0.55] opacity-85'
    : ''
  const itemPreviewClassName = visualState === 'processed'
    ? 'adminProcessedOrderPreview'
    : 'border-border bg-[var(--card-bg-strong)]'
  const statusLabel = getOrderStatusLabel(order, order.status)

  return (
    <article className={`adminLiveOrderCard flex h-[300px] w-[300px] max-w-[calc(100vw-64px)] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border shadow-none ${visualState === 'active' ? 'is-live' : ''} ${cardToneClassName}`}>
      <div className={`flex min-h-0 flex-1 flex-col gap-2 p-3 ${contentToneClassName}`}>
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="eyebrow !mb-0 leading-4">{sourceLabel}</p>
            <h3 className="m-0 truncate text-base font-extrabold leading-6">#{order.id.slice(0, 8)}</h3>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
            <StatusBadge>{statusLabel}</StatusBadge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-0 rounded-full border border-[rgb(var(--accent-rgb)/0.34)] bg-[var(--card-bg-strong)] px-2.5 py-1 text-xs font-bold text-[var(--accent)] shadow-none hover:border-[rgb(var(--accent-rgb)/0.58)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              title="Print KOT"
              aria-label={`Print KOT for order ${order.id.slice(0, 8)}`}
              onClick={() => onOpenOrderKotDialog(order)}
            >
              <Printer aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
              KOT
            </Button>
          </div>
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {formatOrderIdentity(order.ordered_by_name, order.ordered_by_phone)}
          </p>
          <p className="finePrint">Updated {formatTimestamp(order.created_at)}</p>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto rounded-xl border px-2.5 py-2 ${itemPreviewClassName}`}>
          {order.items.length === 0 ? (
            <p className="finePrint">No items</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate">{item.item_name}</span>
                  <span className="shrink-0 font-semibold">x{item.quantity}</span>
                  {visualState === 'active' ? (
                    <span className="flex shrink-0 gap-1">
                      <AdminOrderItemActions
                        order={order}
                        item={item}
                        orderMutations={orderMutations}
                      />
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
        {order.note ? <p className="finePrint">Note: {order.note}</p> : null}

        <div className="flex shrink-0 flex-wrap items-end justify-between gap-2">
          <div>
            <p className="finePrint">Total</p>
            <strong>{toPrice(order.total_cents)}</strong>
          </div>
          <AdminOrderIconStatusActions order={order} orderMutations={orderMutations} />
        </div>
      </div>
    </article>
  )
}

function OrdersCardGrid({
  emptyMessage,
  orders,
  orderMutations,
  onOpenOrderKotDialog,
  tableLabelById,
  visualState
}: {
  emptyMessage: string
  orders: AdminOrder[]
  orderMutations: ReturnType<typeof useAdminOrderMutations>
  onOpenOrderKotDialog: (order: AdminOrder) => void
  tableLabelById: Map<string, string>
  visualState: 'active' | 'processed'
}) {
  if (orders.length === 0) {
    return <p className="finePrint">{emptyMessage}</p>
  }

  return (
    <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          orderMutations={orderMutations}
          onOpenOrderKotDialog={onOpenOrderKotDialog}
          tableLabelById={tableLabelById}
          visualState={visualState}
        />
      ))}
    </div>
  )
}

export function OrdersOperationsView({
  activeOrders,
  onAddOrder,
  onOpenOrderKotDialog,
  orderMutations,
  processedOrders,
  tableLabelById
}: OrdersOperationsViewProps) {
  const [activeFilter, setActiveFilter] = useState<OrderStatusFilter>(null)
  const [processedFilter, setProcessedFilter] = useState<OrderStatusFilter>(null)
  const visibleActiveOrders = activeFilter
    ? activeOrders.filter((order) => order.status === activeFilter)
    : activeOrders
  const visibleProcessedOrders = processedFilter
    ? processedOrders.filter((order) => order.status === processedFilter)
    : processedOrders

  return (
    <div className="sectionStack">
      <div className="adminConsoleHeader">
        <div className="heroHeader compact">
          <p className="eyebrow">Daily operations</p>
          <h1>Orders</h1>
          <p className="lead">Track active and processed orders from one list.</p>
        </div>
        <Button type="button" onClick={onAddOrder}>Add order</Button>
      </div>

      <SectionCard>
        <OrdersSectionHeader
          count={visibleActiveOrders.length}
          eyebrow="Active"
          title="Active orders"
          filters={(
            <OrderStatusFilters
              filter={activeFilter}
              orders={activeOrders}
              statuses={['placed', 'preparing']}
              labelForStatus={(status) => status === 'placed' ? 'Placed' : 'Preparing'}
              onFilterChange={setActiveFilter}
            />
          )}
        />
        <OrdersCardGrid
          orders={visibleActiveOrders}
          orderMutations={orderMutations}
          onOpenOrderKotDialog={onOpenOrderKotDialog}
          tableLabelById={tableLabelById}
          visualState="active"
          emptyMessage="No active orders."
        />
      </SectionCard>

      <SectionCard>
        <OrdersSectionHeader
          count={visibleProcessedOrders.length}
          eyebrow="Processed"
          title="Processed orders"
          filters={(
            <OrderStatusFilters
              filter={processedFilter}
              orders={processedOrders}
              statuses={['served', 'cancelled']}
              labelForStatus={(status) => status === 'served' ? 'Served/Packed' : 'Cancelled'}
              onFilterChange={setProcessedFilter}
            />
          )}
        />
        <OrdersCardGrid
          orders={visibleProcessedOrders}
          orderMutations={orderMutations}
          onOpenOrderKotDialog={onOpenOrderKotDialog}
          tableLabelById={tableLabelById}
          visualState="processed"
          emptyMessage="No processed orders yet."
        />
      </SectionCard>
    </div>
  )
}

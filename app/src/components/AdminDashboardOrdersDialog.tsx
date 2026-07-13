'use client'

import { useMemo, useState } from 'react'
import { EmptyStateCard } from '@/components/AppCards'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminDashboardOrderDetail } from '@/lib/admin-data'

type DashboardOrderGroup = {
  id: string
  type: 'table_session' | 'out_check'
  title: string
  location: string
  name: string
  phone: string
  time: string
  totalCents: number
  billableTotalCents: number
  itemCount: number
  orders: AdminDashboardOrderDetail[]
}

function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function formatOrderTimestamp(value: string, timezone: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value))
}

function getPlacedByName(order: AdminDashboardOrderDetail) {
  return order.orderedByName || order.guestName || order.outCheckCustomerName || 'Guest'
}

function getGuestName(order: AdminDashboardOrderDetail) {
  return order.guestName || order.outCheckCustomerName || order.orderedByName || 'Guest'
}

function getCustomerPhone(order: AdminDashboardOrderDetail) {
  return (
    order.orderedByPhone ||
    order.guestPhone ||
    order.outCheckCustomerPhone ||
    'No phone captured'
  )
}

function getOrderLocation(order: AdminDashboardOrderDetail) {
  return order.tableId ? order.tableLabel ?? `Table ${order.tableId.slice(0, 8)}` : 'Out check'
}

function getItemCount(order: AdminDashboardOrderDetail) {
  return order.items.reduce((count, item) => count + item.quantity, 0)
}

function getPortionLabel(portion: AdminDashboardOrderDetail['items'][number]['portion']) {
  if (!portion) {
    return null
  }

  return portion === 'half' ? 'Half' : 'Full'
}

function getGroupKey(order: AdminDashboardOrderDetail) {
  if (order.sessionId || order.tableId) {
    return `table-${order.sessionId ?? order.tableId ?? order.id}`
  }

  return `out-${order.outCheckId ?? order.id}`
}

function getGroupType(order: AdminDashboardOrderDetail): DashboardOrderGroup['type'] {
  return order.sessionId || order.tableId ? 'table_session' : 'out_check'
}

function getGroupName(order: AdminDashboardOrderDetail) {
  if (getGroupType(order) === 'table_session') {
    return order.guestName || order.orderedByName || 'Guest'
  }

  return order.outCheckCustomerName || order.orderedByName || 'Guest'
}

function getGroupPhone(order: AdminDashboardOrderDetail) {
  if (getGroupType(order) === 'table_session') {
    return order.guestPhone || order.orderedByPhone || 'No phone captured'
  }

  return order.outCheckCustomerPhone || order.orderedByPhone || 'No phone captured'
}

function getGroupTime(order: AdminDashboardOrderDetail) {
  return order.sessionStartedAt || order.outCheckCreatedAt || order.createdAt
}

function buildOrderGroups(orders: AdminDashboardOrderDetail[]) {
  const groups = new Map<string, DashboardOrderGroup>()

  for (const order of orders) {
    const key = getGroupKey(order)
    const existing = groups.get(key)

    if (existing) {
      existing.totalCents += order.totalCents
      existing.billableTotalCents += order.status === 'cancelled' ? 0 : order.totalCents
      existing.itemCount += getItemCount(order)
      existing.orders.push(order)

      if (new Date(order.createdAt).getTime() < new Date(existing.time).getTime()) {
        existing.time = order.createdAt
      }

      continue
    }

    const type = getGroupType(order)
    const location = getOrderLocation(order)

    groups.set(key, {
      id: key,
      type,
      title: type === 'table_session' ? 'Table session' : 'Out check',
      location,
      name: getGroupName(order),
      phone: getGroupPhone(order),
      time: getGroupTime(order),
      totalCents: order.totalCents,
      billableTotalCents: order.status === 'cancelled' ? 0 : order.totalCents,
      itemCount: getItemCount(order),
      orders: [order]
    })
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      orders: [...group.orders].sort(
        (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
      )
    }))
    .sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())
}

export default function AdminDashboardOrdersDialog({
  orders,
  rangeLabel,
  timezone
}: {
  orders: AdminDashboardOrderDetail[]
  rangeLabel: string
  timezone: string
}) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const orderGroups = useMemo(() => buildOrderGroups(orders), [orders])
  const summary = useMemo(() => {
    const tableGroups = orderGroups.filter((group) => group.type === 'table_session')
    const outCheckGroups = orderGroups.filter((group) => group.type === 'out_check')
    const totalCents = orderGroups.reduce((sum, group) => sum + group.billableTotalCents, 0)
    const tableTotalCents = tableGroups.reduce((sum, group) => sum + group.billableTotalCents, 0)
    const outCheckTotalCents = outCheckGroups.reduce((sum, group) => sum + group.billableTotalCents, 0)

    return {
      totalCents,
      tableSessionCount: tableGroups.length,
      tableTotalCents,
      outCheckCount: outCheckGroups.length,
      outCheckTotalCents
    }
  }, [orderGroups])
  const visibleGroups = showAll ? orderGroups : orderGroups.slice(0, 8)

  return (
    <SectionCard as="div" density="compact" className="bg-[var(--card-bg-strong)]">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="eyebrow">Past orders</p>
          <h2>Checks in selected range</h2>
          <p>
            Open a popup with table-session and out-check totals for {rangeLabel}, followed by the
            actual table sessions and out checks.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="form" className="md:w-auto">
              View orders in range
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[min(920px,calc(100vw-24px))]">
            <DialogHeader>
              <DialogTitle>Orders in {rangeLabel}</DialogTitle>
              <DialogDescription>
                Review table-session and out-check totals, then expand any check to view orders and items.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
                <p className="finePrint">Table sessions</p>
                <strong className="text-2xl">{summary.tableSessionCount}</strong>
                <p className="finePrint">{toPrice(summary.tableTotalCents)}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
                <p className="finePrint">Out checks</p>
                <strong className="text-2xl">{summary.outCheckCount}</strong>
                <p className="finePrint">{toPrice(summary.outCheckTotalCents)}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
                <p className="finePrint">Today total</p>
                <strong className="text-2xl">{toPrice(summary.totalCents)}</strong>
                <p className="finePrint">
                  {summary.tableSessionCount + summary.outCheckCount} check{summary.tableSessionCount + summary.outCheckCount === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex max-h-[58vh] flex-col gap-3 overflow-y-auto pr-1">
              {orderGroups.length === 0 ? (
                <EmptyStateCard
                  eyebrow="No orders"
                  title="No past orders in this range"
                  description="Change the dashboard date range to review previous order details."
                />
              ) : (
                <>
                  {visibleGroups.map((group) => (
                  <details
                    key={group.id}
                    className="group rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4"
                  >
                    <summary className="grid cursor-pointer list-none gap-3 md:grid-cols-[1.2fr_0.9fr_0.9fr_auto] md:items-center [&::-webkit-details-marker]:hidden">
                      <div>
                        <p className="finePrint">{group.title}</p>
                        <strong>{group.location}</strong>
                        <p className="finePrint">{formatOrderTimestamp(group.time, timezone)}</p>
                      </div>
                      <div>
                        <p className="finePrint">Name</p>
                        <strong>{group.name}</strong>
                        <p className="finePrint">{group.phone}</p>
                      </div>
                      <div>
                        <p className="finePrint">Total</p>
                        <strong>{toPrice(group.billableTotalCents)}</strong>
                        <p className="finePrint">
                          {group.orders.length} order{group.orders.length === 1 ? '' : 's'} / {group.itemCount} item{group.itemCount === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 md:justify-end">
                        <StatusBadge variant={group.type === 'table_session' ? 'secondary' : 'outline'}>
                          {group.type === 'table_session' ? 'Table session' : 'Out check'}
                        </StatusBadge>
                        <span className="text-sm font-semibold text-[var(--accent)] group-open:hidden">
                          Expand
                        </span>
                        <span className="hidden text-sm font-semibold text-[var(--accent)] group-open:inline">
                          Collapse
                        </span>
                      </div>
                    </summary>

                    <div className="mt-4 border-t border-[var(--border)] pt-4">
                      <div className="flex flex-col gap-3">
                        {group.orders.map((order) => {
                          const itemCount = getItemCount(order)

                          return (
                            <div
                              key={order.id}
                              className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4"
                            >
                              <div className="grid gap-3 md:grid-cols-2">
                                <div>
                                  <SummaryRow>
                                    <span>Order time</span>
                                    <strong>{formatOrderTimestamp(order.createdAt, timezone)}</strong>
                                  </SummaryRow>
                                  <SummaryRow>
                                    <span>Amount</span>
                                    <strong>{toPrice(order.totalCents)}</strong>
                                  </SummaryRow>
                                  <SummaryRow>
                                    <span>Status</span>
                                    <StatusBadge variant={order.status === 'cancelled' ? 'outline' : 'secondary'}>
                                      {order.status}
                                    </StatusBadge>
                                  </SummaryRow>
                                </div>
                                <div>
                                  <SummaryRow>
                                    <span>Placed by</span>
                                    <strong>{getPlacedByName(order)}</strong>
                                  </SummaryRow>
                                  <SummaryRow>
                                    <span>Guest name</span>
                                    <strong>{getGuestName(order)}</strong>
                                  </SummaryRow>
                                  <SummaryRow>
                                    <span>Phone number</span>
                                    <strong>{getCustomerPhone(order)}</strong>
                                  </SummaryRow>
                                  {order.note ? (
                                    <SummaryRow>
                                      <span>Note</span>
                                      <strong>{order.note}</strong>
                                    </SummaryRow>
                                  ) : null}
                                </div>
                              </div>

                              <div className="mt-4">
                                <SummaryRow>
                                  <span className="eyebrow">Items</span>
                                  <strong>{itemCount}</strong>
                                </SummaryRow>
                                <div className="mt-2 flex flex-col gap-2">
                                  {order.items.length === 0 ? (
                                    <p className="finePrint">No item lines were recorded for this order.</p>
                                  ) : (
                                    order.items.map((item, index) => {
                                      const portionLabel = getPortionLabel(item.portion)

                                      return (
                                        <SummaryRow
                                          key={`${order.id}-${item.itemName}-${index}`}
                                          className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3"
                                        >
                                          <span>
                                            {item.itemName}
                                            {portionLabel ? (
                                              <span className="finePrint ml-2 inline">({portionLabel})</span>
                                            ) : null}
                                          </span>
                                          <strong>Qty {item.quantity} - {toPrice(item.lineTotalCents)}</strong>
                                        </SummaryRow>
                                      )
                                    })
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </details>
                  ))}

                  {orderGroups.length > visibleGroups.length ? (
                    <button
                      type="button"
                      className="self-start text-sm font-semibold text-[var(--accent)]"
                      onClick={() => setShowAll(true)}
                    >
                      Show all {orderGroups.length} checks
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </SectionCard>
  )
}

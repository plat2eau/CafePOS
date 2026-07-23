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
import { buildOrderGroups, getOrderGroupsSummary } from '@/features/admin-dashboard/orders-dialog/helpers'
import { OrderGroupCard } from '@/features/admin-dashboard/orders-dialog/OrderGroupCard'
import { OrdersSummaryCards } from '@/features/admin-dashboard/orders-dialog/OrdersSummaryCards'
import type { AdminDashboardOrderDetail } from '@/lib/admin-data'

type AdminDashboardOrdersDialogProps = {
  orders: AdminDashboardOrderDetail[]
  rangeLabel: string
  timezone: string
}

export default function AdminDashboardOrdersDialog({
  orders,
  rangeLabel,
  timezone
}: AdminDashboardOrdersDialogProps) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const orderGroups = useMemo(() => buildOrderGroups(orders), [orders])
  const summary = useMemo(() => getOrderGroupsSummary(orderGroups), [orderGroups])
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

            <OrdersSummaryCards summary={summary} />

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
                    <OrderGroupCard key={group.id} group={group} timezone={timezone} />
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

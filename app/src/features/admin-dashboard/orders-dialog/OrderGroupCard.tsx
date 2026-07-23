import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import {
  formatOrderTimestamp,
  getCustomerPhone,
  getGuestName,
  getItemCount,
  getPlacedByName,
  getPortionLabel,
  toPrice
} from './helpers'
import type { DashboardOrderGroup } from './types'

type OrderGroupCardProps = {
  group: DashboardOrderGroup
  timezone: string
}

export function OrderGroupCard({ group, timezone }: OrderGroupCardProps) {
  return (
    <details className="group rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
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
          {group.orders.map((order) => (
            <OrderCard key={order.id} order={order} timezone={timezone} />
          ))}
        </div>
      </div>
    </details>
  )
}

type OrderCardProps = {
  order: DashboardOrderGroup['orders'][number]
  timezone: string
}

function OrderCard({ order, timezone }: OrderCardProps) {
  const itemCount = getItemCount(order)

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4">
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
}

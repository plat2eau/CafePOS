import { EmptyStateCard } from '@/components/AppCards'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminDashboardTopItem } from '@/lib/admin-data'
import { renderBarWidth, toPrice } from './helpers'

type RankingListProps = {
  eyebrow: string
  title: string
  description: string
  items: AdminDashboardTopItem[]
  metricLabel: 'quantity' | 'revenue'
}

export function RankingList({
  eyebrow,
  title,
  description,
  items,
  metricLabel
}: RankingListProps) {
  const maxValue =
    items.length > 0
      ? Math.max(...items.map((item) => (metricLabel === 'quantity' ? item.quantity : item.revenueCents)))
      : 0

  return (
    <SectionCard>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>

      <div className="stack">
        {items.length === 0 ? (
          <EmptyStateCard
            eyebrow="No sales yet"
            title="No product activity"
            description="Selected-range sales will populate this ranking."
          />
        ) : (
          items.map((item, index) => {
            const value = metricLabel === 'quantity' ? item.quantity : item.revenueCents

            return (
              <div
                key={`${item.itemName}-${index}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4"
              >
                <SummaryRow>
                  <strong>{item.itemName}</strong>
                  <span>{metricLabel === 'quantity' ? `${item.quantity} sold` : toPrice(item.revenueCents)}</span>
                </SummaryRow>
                <div className="mt-3 h-2 rounded-full bg-[rgb(var(--accent-rgb)/0.12)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: renderBarWidth(value, maxValue) }}
                  />
                </div>
                <div className="mt-3">
                  <SummaryRow className="text-sm">
                    <span>Revenue</span>
                    <span>{toPrice(item.revenueCents)}</span>
                  </SummaryRow>
                  <SummaryRow className="text-sm">
                    <span>Quantity</span>
                    <span>{item.quantity}</span>
                  </SummaryRow>
                </div>
              </div>
            )
          })
        )}
      </div>
    </SectionCard>
  )
}

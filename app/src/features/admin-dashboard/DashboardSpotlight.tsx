import { EmptyStateCard } from '@/components/AppCards'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminDashboardData } from '@/lib/admin-data'
import { getOrderCountForTrendPoint, getPeakSalesPoint, toPrice } from './helpers'

type DashboardSpotlightProps = {
  dashboard: AdminDashboardData
}

export function DashboardSpotlight({ dashboard }: DashboardSpotlightProps) {
  const mostSoldItem = dashboard.topItemsByQuantity[0] ?? null
  const peakSalesPoint = getPeakSalesPoint(dashboard.salesTrend)

  return (
    <div className="grid">
      <SectionCard tone="support">
        <p className="eyebrow">Product spotlight</p>
        <h2>Most sold item</h2>
        <p>Best-performing item by quantity across selected-range non-cancelled orders.</p>

        {mostSoldItem ? (
          <div className="contentStack">
            <SummaryRow>
              <strong>{mostSoldItem.itemName}</strong>
              <span>{mostSoldItem.quantity} sold</span>
            </SummaryRow>
            <SummaryRow>
              <span>Revenue contribution</span>
              <strong>{toPrice(mostSoldItem.revenueCents)}</strong>
            </SummaryRow>
          </div>
        ) : (
          <EmptyStateCard
            eyebrow="Awaiting sales"
            title="No most-sold item yet"
            description="The first non-cancelled sale in this range will populate this card."
            tone="support"
          />
        )}
      </SectionCard>

      <SectionCard tone="support">
        <p className="eyebrow">Peak period</p>
        <h2>Best revenue {dashboard.trendGranularity === 'hour' ? 'hour' : 'day'}</h2>
        <p>Highest-grossing {dashboard.trendGranularity} in the selected range.</p>

        {peakSalesPoint && peakSalesPoint.revenueCents > 0 ? (
          <div className="contentStack">
            <SummaryRow>
              <strong>{peakSalesPoint.label}</strong>
              <span>{toPrice(peakSalesPoint.revenueCents)}</span>
            </SummaryRow>
            <SummaryRow>
              <span>Orders in that {dashboard.trendGranularity}</span>
              <strong>{getOrderCountForTrendPoint(dashboard.orderTrend, peakSalesPoint.key)}</strong>
            </SummaryRow>
          </div>
        ) : (
          <EmptyStateCard
            eyebrow="No revenue yet"
            title="Peak period unavailable"
            description="Range performance will appear once the selected range records its first sale."
            tone="support"
          />
        )}
      </SectionCard>
    </div>
  )
}

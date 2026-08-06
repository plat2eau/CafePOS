import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminDashboardData } from '@/lib/admin-data'
import { formatPercent, toPrice } from './helpers'

type DashboardSalesMixProps = {
  dashboard: AdminDashboardData
}

export function DashboardSalesMix({ dashboard }: DashboardSalesMixProps) {
  const totalSalesCents = dashboard.kpis.salesCents
  const totalOrderCount = dashboard.salesMix.tableOrderCount + dashboard.salesMix.outOrderCount

  return (
    <div className="grid">
      <SectionCard>
        <p className="eyebrow">Sales mix</p>
        <h2>Table vs out-check orders</h2>
        <p>Revenue and order volume split for selected-range non-cancelled business.</p>

        <div className="contentStack">
          <SummaryRow>
            <strong>Table sales</strong>
            <span>
              {toPrice(dashboard.salesMix.tableSalesCents)} - {dashboard.salesMix.tableOrderCount} orders -{' '}
              {formatPercent(dashboard.salesMix.tableSalesCents, totalSalesCents)}
            </span>
          </SummaryRow>
          <SummaryRow>
            <strong>Out-check orders</strong>
            <span>
              {toPrice(dashboard.salesMix.outOrderSalesCents)} - {dashboard.salesMix.outOrderCount} orders -{' '}
              {formatPercent(dashboard.salesMix.outOrderSalesCents, totalSalesCents)}
            </span>
          </SummaryRow>
          <SummaryRow variant="total">
            <span>Total selected sales mix</span>
            <strong>
              {toPrice(totalSalesCents)} - {totalOrderCount} orders
            </strong>
          </SummaryRow>
        </div>
      </SectionCard>

      <SectionCard>
        <p className="eyebrow">Status mix</p>
        <h2>Order status breakdown</h2>
        <p>Counts for all orders created in the selected range, including cancellations.</p>

        <div className="contentStack">
          {Object.entries(dashboard.salesMix.statusBreakdown).map(([status, count]) => (
            <SummaryRow key={status}>
              <StatusBadge>{status}</StatusBadge>
              <strong>{count}</strong>
            </SummaryRow>
          ))}
          <SummaryRow variant="total">
            <span>Cancelled value</span>
            <strong>
              {toPrice(dashboard.salesMix.cancelledValueCents)} - {dashboard.salesMix.cancelledOrderCount} cancelled
            </strong>
          </SummaryRow>
        </div>
      </SectionCard>
    </div>
  )
}

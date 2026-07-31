import { MetricCard } from '@/components/AppCards'
import AdminDashboardDateFilter from '@/components/AdminDashboardDateFilter'
import AdminDashboardOrdersDialog from '@/components/AdminDashboardOrdersDialog'
import { Badge } from '@/components/ui/badge'
import type { AdminDashboardData } from '@/lib/admin-data'
import { DashboardExports } from './DashboardExports'
import { DashboardOpsSnapshot } from './DashboardOpsSnapshot'
import { DashboardSalesMix } from './DashboardSalesMix'
import { DashboardSpotlight } from './DashboardSpotlight'
import { formatGeneratedAt, toPrice } from './helpers'
import { RankingList } from './RankingList'
import { TrendCard } from './TrendCard'

type AdminDashboardViewProps = {
  dashboard: AdminDashboardData
}

export function AdminDashboardView({ dashboard }: AdminDashboardViewProps) {
  const rangeLabel = dashboard.range.isFallback
    ? `${dashboard.range.label} (fallback)`
    : dashboard.range.label

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <div className="heroHeader compact">
          <h1>Dashboard</h1>
          <p className="lead">
            Review gross sales, order mix, product movement, and the current floor snapshot without leaving the admin area.
          </p>
          <div className="metaPillRow">
            <Badge variant="meta">Range {rangeLabel}</Badge>
            <Badge variant="meta">Updated {formatGeneratedAt(dashboard.generatedAt)}</Badge>
          </div>
        </div>

        <AdminDashboardDateFilter
          fromDate={dashboard.range.fromDate}
          toDate={dashboard.range.toDate}
          timezone={dashboard.range.timezone}
        />

        <AdminDashboardOrdersDialog
          orders={dashboard.orders}
          rangeLabel={rangeLabel}
          timezone={dashboard.range.timezone}
        />

        <DashboardKpis dashboard={dashboard} />
        <DashboardTrends dashboard={dashboard} />
        <DashboardSalesMix dashboard={dashboard} />
        <DashboardSpotlight dashboard={dashboard} />
        <DashboardRankings dashboard={dashboard} />
        <DashboardExports range={dashboard.range} />
        <DashboardOpsSnapshot dashboard={dashboard} />
      </section>
    </main>
  )
}

function DashboardKpis({ dashboard }: AdminDashboardViewProps) {
  return (
    <div className="compactGrid">
      <MetricCard
        eyebrow="Sales"
        value={toPrice(dashboard.kpis.salesCents)}
        description="Gross sales from non-cancelled orders in the selected range."
        tone="success"
      />
      <MetricCard
        eyebrow="Orders"
        value={dashboard.kpis.orderCount}
        description="Non-cancelled orders created in the selected range."
      />
      <MetricCard
        eyebrow="Average order"
        value={toPrice(dashboard.kpis.averageOrderValueCents)}
        description="Average gross value across selected-range non-cancelled orders."
      />
      <MetricCard
        eyebrow="Active tables now"
        value={dashboard.kpis.activeTablesNow}
        description="Tables with an active guest session right now."
        tone="support"
      />
    </div>
  )
}

function DashboardTrends({ dashboard }: AdminDashboardViewProps) {
  const display = dashboard.trendGranularity === 'day' ? 'graph' : 'bars'

  return (
    <div className="grid">
      <TrendCard
        eyebrow="Sales trend"
        title={dashboard.trendGranularity === 'hour' ? 'Hourly sales' : 'Daily sales'}
        description="Gross sales by selected range bucket."
        points={dashboard.salesTrend}
        metricLabel="revenue"
        display={display}
      />
      <TrendCard
        eyebrow="Order trend"
        title={dashboard.trendGranularity === 'hour' ? 'Hourly orders' : 'Daily orders'}
        description="Non-cancelled order counts by selected range bucket."
        points={dashboard.orderTrend}
        metricLabel="orders"
        display={display}
      />
    </div>
  )
}

function DashboardRankings({ dashboard }: AdminDashboardViewProps) {
  return (
    <div className="grid">
      <RankingList
        eyebrow="Top items"
        title="Top 5 by quantity"
        description="Most frequently sold items in the selected range, using stored item names so custom items still count."
        items={dashboard.topItemsByQuantity}
        metricLabel="quantity"
      />
      <RankingList
        eyebrow="Top revenue"
        title="Top 5 by revenue"
        description="Highest-grossing items in the selected range across non-cancelled order lines."
        items={dashboard.topItemsByRevenue}
        metricLabel="revenue"
      />
    </div>
  )
}

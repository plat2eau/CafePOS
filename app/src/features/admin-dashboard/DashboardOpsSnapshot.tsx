import { MetricCard } from '@/components/AppCards'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { SurfaceCard } from '@/components/ui/surface-card'
import type { AdminDashboardData } from '@/lib/admin-data'
import { formatMinutes, formatTimestamp } from './helpers'

type DashboardOpsSnapshotProps = {
  dashboard: AdminDashboardData
}

export function DashboardOpsSnapshot({ dashboard }: DashboardOpsSnapshotProps) {
  return (
    <SectionCard>
      <p className="eyebrow">Ops snapshot</p>
      <h2>What needs attention right now</h2>
      <p>Current service load pulled from active sessions and open service requests.</p>

      <div className="compactGrid">
        <MetricCard
          eyebrow="Open requests now"
          value={dashboard.opsSnapshot.openServiceRequests}
          description="Current payment or assistance requests still open."
          tone="support"
        />
        <MetricCard
          eyebrow="Oldest request now"
          value={formatMinutes(dashboard.opsSnapshot.oldestOpenRequestMinutes)}
          description="Age of the oldest unresolved service request."
          tone="support"
        />
        <MetricCard
          eyebrow="Occupied tables now"
          value={dashboard.opsSnapshot.occupiedTables}
          description="Tables currently tied to an active guest session."
          tone="support"
        />
        <MetricCard
          eyebrow="Longest open now"
          value={
            dashboard.opsSnapshot.longestOpenTableSession
              ? formatMinutes(dashboard.opsSnapshot.longestOpenTableSession.durationMinutes)
              : 'None'
          }
          description="Duration of the longest active table session."
          tone="support"
        />
      </div>

      {dashboard.opsSnapshot.longestOpenTableSession ? (
        <SurfaceCard className="contentStack">
          <SummaryRow>
            <strong>Longest open table</strong>
            <span>Table {dashboard.opsSnapshot.longestOpenTableSession.tableId}</span>
          </SummaryRow>
          <SummaryRow>
            <span>Guest</span>
            <span>{dashboard.opsSnapshot.longestOpenTableSession.guestName}</span>
          </SummaryRow>
          <SummaryRow>
            <span>Started</span>
            <span>{formatTimestamp(dashboard.opsSnapshot.longestOpenTableSession.startedAt)}</span>
          </SummaryRow>
        </SurfaceCard>
      ) : null}
    </SectionCard>
  )
}

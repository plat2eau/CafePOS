import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { createBackendHttpClient } from '@/lib/backend/http/client'

export default async function DatabaseStatus() {
  const client = createBackendHttpClient()
  const [health, readiness] = await Promise.all([
    client.getHealth().catch(() => null),
    client.getReadiness().catch(() => null)
  ])
  const isBackendReachable = health?.ok === true
  const isDatabaseReachable = readiness?.ok === true
  const isReady = isBackendReachable && isDatabaseReachable

  return (
    <SectionCard tone={isReady ? 'support' : 'warning'}>
      <p className="eyebrow">Environment</p>
      <h2>Service Status</h2>
      <p>
        Runtime status:{' '}
        <strong>
          {isReady
            ? 'backend and database reachable'
            : isBackendReachable
              ? 'backend reachable, database unavailable'
              : 'backend unavailable'}
        </strong>
      </p>
      <div className="stack">
        <SummaryRow>
          <span>Backend service</span>
          <span
            className={isBackendReachable ? 'readinessBadge ready' : 'readinessBadge blocked'}
          >
            {health ? 'reachable' : 'unavailable'}
          </span>
        </SummaryRow>
        <SummaryRow>
          <span>Postgres database</span>
          <span
            className={isDatabaseReachable ? 'readinessBadge ready' : 'readinessBadge blocked'}
          >
            {readiness?.database ?? 'Unknown'}
          </span>
        </SummaryRow>
      </div>
      {!isReady ? (
        <p className="finePrint">
          Confirm the backend URL, Render service status, and Supabase database connection before
          running live trials.
        </p>
      ) : null}
    </SectionCard>
  )
}

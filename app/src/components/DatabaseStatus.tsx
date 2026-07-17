import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { createBackendHttpClient } from '@/lib/backend/http/client'

export default async function DatabaseStatus() {
  const client = createBackendHttpClient()
  const readiness = await client.getReadiness().catch(() => null)
  const isReady = readiness?.ok === true

  return (
    <SectionCard tone={isReady ? 'support' : 'warning'}>
      <p className="eyebrow">Environment</p>
      <h2>Database Readiness</h2>
      <p>
        Schema status:{' '}
        <strong>{isReady ? 'service and database reachable' : 'service check unavailable'}</strong>
      </p>
      <div className="stack">
        <SummaryRow>
          <span>Backend service</span>
          <span className={isReady ? 'readinessBadge ready' : 'readinessBadge blocked'}>
            {readiness ? readiness.service : 'Unavailable'}
          </span>
        </SummaryRow>
        <SummaryRow>
          <span>Postgres database</span>
          <span className={isReady ? 'readinessBadge ready' : 'readinessBadge blocked'}>
            {readiness?.database ?? 'Unknown'}
          </span>
        </SummaryRow>
      </div>
      {!isReady ? (
        <p className="finePrint">
          Start the backend service and apply the latest database migrations before running live trials.
        </p>
      ) : null}
    </SectionCard>
  )
}

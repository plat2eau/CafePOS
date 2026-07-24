import {
  healthResponseSchema,
  readinessResponseSchema,
  type HealthResponse,
  type ReadinessResponse
} from '@cafepos/backend-contract'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'

type StatusResult<T> =
  | {
      data: T
      error: null
    }
  | {
      data: null
      error: string
    }

async function getBackendStatus<T>(
  path: string,
  parse: (payload: unknown) => T
): Promise<StatusResult<T>> {
  const baseUrl = process.env.BACKEND_SERVICE_URL

  if (!baseUrl) {
    return {
      data: null,
      error: 'Missing BACKEND_SERVICE_URL.'
    }
  }

  const response = await fetch(new URL(path, baseUrl), {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000)
  }).catch((error: unknown) => ({
    error: error instanceof Error ? error.message : 'Request failed.'
  }))

  if ('error' in response) {
    return {
      data: null,
      error: response.error
    }
  }

  const payload = await response.json().catch((error: unknown) => ({
    parseError: error instanceof Error ? error.message : 'Could not parse JSON.'
  }))

  if (payload && typeof payload === 'object' && 'parseError' in payload) {
    return {
      data: null,
      error: String(payload.parseError)
    }
  }

  if (!response.ok) {
    return {
      data: null,
      error: `HTTP ${response.status}`
    }
  }

  try {
    return {
      data: parse(payload),
      error: null
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Response did not match schema.'
    }
  }
}

export default async function DatabaseStatus() {
  const [healthResult, readinessResult] = await Promise.all([
    getBackendStatus<HealthResponse>('/health', (payload) =>
      healthResponseSchema.parse(payload)
    ),
    getBackendStatus<ReadinessResponse>('/ready', (payload) =>
      readinessResponseSchema.parse(payload)
    )
  ])
  const health = healthResult.data
  const readiness = readinessResult.data
  const isBackendReachable = health?.ok === true
  const isDatabaseReachable = readiness?.ok === true
  const isReady = isBackendReachable && isDatabaseReachable
  const statusError = healthResult.error ?? readinessResult.error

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
          {statusError ??
            'Confirm the backend URL, Render service status, and Supabase database connection before running live trials.'}
        </p>
      ) : null}
    </SectionCard>
  )
}

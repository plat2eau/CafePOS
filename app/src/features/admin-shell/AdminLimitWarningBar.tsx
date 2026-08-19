'use client'

import { useEffect, useMemo, useState } from 'react'
import type { CafeAccount } from '@cafepos/backend-contract'
import { TriangleAlert, X } from 'lucide-react'

type AdminLimitWarningBarProps = {
  usage: CafeAccount['usage'] | null
}

const warningThreshold = 0.7
const hardLimitMessage =
  'You will not be able to create more until usage is reduced or the plan is adjusted: '

function getWarningMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => {
    if (metric.limit === null || metric.limit <= 0) {
      return false
    }

    return metric.used < metric.limit && metric.used / metric.limit >= warningThreshold
  })
}

function getGraceMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => {
    if (metric.enforcement !== 'soft' || metric.limit === null) {
      return false
    }

    return metric.used >= metric.limit && (metric.blockAt == null || metric.used < metric.blockAt)
  })
}

function getExceededMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => {
    if (metric.limit === null) return false

    if (metric.enforcement === 'soft') {
      return metric.blockAt != null && metric.used >= metric.blockAt
    }

    return metric.used >= metric.limit
  })
}

function formatMetric(metric: CafeAccount['usage'][number]) {
  const graceLabel =
    metric.enforcement === 'soft' && metric.blockAt ? `, grace until ${metric.blockAt}` : ''

  return `${metric.label} ${metric.used}/${metric.limit}${graceLabel}`
}

export function AdminLimitWarningBar({ usage }: AdminLimitWarningBarProps) {
  const warningMetrics = useMemo(() => getWarningMetrics(usage), [usage])
  const graceMetrics = useMemo(() => getGraceMetrics(usage), [usage])
  const exceededMetrics = useMemo(() => getExceededMetrics(usage), [usage])
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    setIsDismissed(false)
  }, [usage])

  if (warningMetrics.length === 0 && graceMetrics.length === 0 && exceededMetrics.length === 0) {
    return null
  }

  function dismissWarning() {
    setIsDismissed(true)
  }

  return (
    <>
      {warningMetrics.length > 0 && !isDismissed ? (
        <div className="adminLimitWarningBar" role="status" aria-live="polite">
          <TriangleAlert
            aria-hidden="true"
            className="adminLimitWarningBarIcon size-5"
            strokeWidth={2.25}
          />
          <div className="adminLimitWarningBarContent">
            <strong>You&apos;re nearing your plan limit.</strong>
            <span>
              You&apos;re close to the limit for: {warningMetrics.map(formatMetric).join(', ')}
            </span>
          </div>
          <button
            type="button"
            className="adminLimitWarningBarClose"
            aria-label="Dismiss limit warning"
            onClick={dismissWarning}
          >
            <X aria-hidden="true" className="size-4" strokeWidth={2.25} />
          </button>
        </div>
      ) : null}
      {graceMetrics.length > 0 ? (
        <div className="adminLimitWarningBar" role="status" aria-live="polite">
          <TriangleAlert
            aria-hidden="true"
            className="adminLimitWarningBarIcon size-5"
            strokeWidth={2.25}
          />
          <div className="adminLimitWarningBarContent">
            <strong>You&apos;re using plan grace.</strong>
            <span>
              Service can continue during the grace window: {graceMetrics.map(formatMetric).join(', ')}
            </span>
          </div>
        </div>
      ) : null}
      {exceededMetrics.length > 0 ? (
        <div className="adminLimitWarningBar isExceeded" role="alert">
          <TriangleAlert
            aria-hidden="true"
            className="adminLimitWarningBarIcon size-5"
            strokeWidth={2.25}
          />
          <div className="adminLimitWarningBarContent">
            <strong>
              {exceededMetrics.every((metric) => metric.enforcement === 'soft')
                ? 'Service-session grace is used up.'
                : "You've reached your plan limit."}
            </strong>
            <span>
              {exceededMetrics.every((metric) => metric.enforcement === 'soft')
                ? 'Contact support before opening more service sessions: '
                : hardLimitMessage}
              {exceededMetrics.map(formatMetric).join(', ')}
            </span>
          </div>
        </div>
      ) : null}
    </>
  )
}

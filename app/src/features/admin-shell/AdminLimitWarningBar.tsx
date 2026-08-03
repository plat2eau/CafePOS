'use client'

import { useEffect, useMemo, useState } from 'react'
import type { CafeAccount } from '@cafepos/backend-contract'
import { TriangleAlert, X } from 'lucide-react'

type AdminLimitWarningBarProps = {
  usage: CafeAccount['usage'] | null
}

const warningThreshold = 0.7

function getWarningMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => {
    if (metric.limit === null || metric.limit <= 0) {
      return false
    }

    return metric.used < metric.limit && metric.used / metric.limit >= warningThreshold
  })
}

function getExceededMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => metric.limit !== null && metric.used >= metric.limit)
}

function formatMetric(metric: CafeAccount['usage'][number]) {
  return `${metric.label} ${metric.used}/${metric.limit}`
}

export function AdminLimitWarningBar({ usage }: AdminLimitWarningBarProps) {
  const warningMetrics = useMemo(() => getWarningMetrics(usage), [usage])
  const exceededMetrics = useMemo(() => getExceededMetrics(usage), [usage])
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    setIsDismissed(false)
  }, [warningMetrics])

  if (warningMetrics.length === 0 && exceededMetrics.length === 0) {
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
      {exceededMetrics.length > 0 ? (
        <div className="adminLimitWarningBar isExceeded" role="alert">
          <TriangleAlert
            aria-hidden="true"
            className="adminLimitWarningBarIcon size-5"
            strokeWidth={2.25}
          />
          <div className="adminLimitWarningBarContent">
            <strong>You&apos;ve crossed your plan limit.</strong>
            <span>
              You won&apos;t be able to create more until usage is reduced or the plan is adjusted:
              {' '}
              {exceededMetrics.map(formatMetric).join(', ')}
            </span>
          </div>
        </div>
      ) : null}
    </>
  )
}

'use client'

import { useEffect, useMemo, useState } from 'react'
import type { CafeAccount } from '@cafepos/backend-contract'
import { TriangleAlert, X } from 'lucide-react'

type AdminLimitWarningBarProps = {
  cafeId: string
  usage: CafeAccount['usage'] | null
}

const warningThreshold = 0.8

function getWarningMetrics(usage: CafeAccount['usage'] | null) {
  return (usage ?? []).filter((metric) => {
    if (metric.limit === null || metric.limit <= 0) {
      return false
    }

    return metric.used / metric.limit >= warningThreshold
  })
}

function getDismissStorageKey(cafeId: string, metrics: CafeAccount['usage']) {
  const signature = metrics
    .map((metric) => `${metric.key}:${metric.used}/${metric.limit}`)
    .join('|')

  return `cafepos-admin-limit-warning-dismissed:${cafeId}:${signature}`
}

function formatMetric(metric: CafeAccount['usage'][number]) {
  return `${metric.label} ${metric.used}/${metric.limit}`
}

export function AdminLimitWarningBar({ cafeId, usage }: AdminLimitWarningBarProps) {
  const warningMetrics = useMemo(() => getWarningMetrics(usage), [usage])
  const storageKey = useMemo(
    () => getDismissStorageKey(cafeId, warningMetrics),
    [cafeId, warningMetrics]
  )
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    setIsDismissed(window.localStorage.getItem(storageKey) === 'true')
  }, [storageKey])

  if (warningMetrics.length === 0 || isDismissed) {
    return null
  }

  function dismissWarning() {
    window.localStorage.setItem(storageKey, 'true')
    setIsDismissed(true)
  }

  return (
    <div className="adminLimitWarningBar" role="status" aria-live="polite">
      <TriangleAlert
        aria-hidden="true"
        className="adminLimitWarningBarIcon size-5"
        strokeWidth={2.25}
      />
      <div className="adminLimitWarningBarContent">
        <strong>You&apos;re nearing your plan limit.</strong>
        <span>{warningMetrics.map(formatMetric).join(', ')}</span>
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
  )
}

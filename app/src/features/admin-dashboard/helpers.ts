import type { AdminDashboardData } from '@/lib/admin-data'
import type { TrendDisplayPoint } from './types'

export function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

export function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short'
  }).format(new Date(value))
}

export function formatGeneratedAt(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    day: 'numeric',
    month: 'short'
  }).format(new Date(value))
}

export function formatMinutes(value: number | null) {
  if (value === null) {
    return 'None'
  }

  if (value < 60) {
    return `${value} min`
  }

  const hours = Math.floor(value / 60)
  const minutes = value % 60

  if (minutes === 0) {
    return `${hours} hr`
  }

  return `${hours} hr ${minutes} min`
}

export function formatPercent(numerator: number, denominator: number) {
  if (denominator <= 0) {
    return '0%'
  }

  return `${Math.round((numerator / denominator) * 100)}%`
}

export function renderBarWidth(value: number, maxValue: number) {
  if (maxValue <= 0) {
    return '0%'
  }

  const width = Math.max((value / maxValue) * 100, value > 0 ? 8 : 0)
  return `${Math.min(width, 100)}%`
}

export function getTrendPointValue(point: TrendDisplayPoint, metricLabel: 'revenue' | 'orders') {
  return metricLabel === 'revenue' ? point.revenueCents ?? 0 : point.orderCount ?? 0
}

export function getTrendValueLabel(value: number, metricLabel: 'revenue' | 'orders') {
  return metricLabel === 'revenue' ? toPrice(value) : value.toString()
}

export function getXAxisLabels(points: TrendDisplayPoint[]) {
  if (points.length <= 2) {
    return points.map((point, index) => ({ ...point, index }))
  }

  const middleIndex = Math.floor((points.length - 1) / 2)

  return [
    { ...points[0], index: 0 },
    { ...points[middleIndex], index: middleIndex },
    { ...points[points.length - 1], index: points.length - 1 }
  ]
}

export function getPeakSalesPoint(points: AdminDashboardData['salesTrend']) {
  return points.reduce<AdminDashboardData['salesTrend'][number] | null>((peak, point) => {
    if (!peak || point.revenueCents > peak.revenueCents) {
      return point
    }

    return peak
  }, null)
}

export function getOrderCountForTrendPoint(
  orderTrend: AdminDashboardData['orderTrend'],
  key: string
) {
  return orderTrend.find((point) => point.key === key)?.orderCount ?? 0
}

export function parseSearchTimestamp(value: string | undefined) {
  if (!value) {
    return null
  }

  const parsed = Number(value)

  return Number.isFinite(parsed) ? Math.floor(parsed) : null
}

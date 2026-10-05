import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { getTrendPointValue, getTrendValueLabel } from './helpers'
import { TrendChart } from './TrendChart'
import type { TrendDisplayPoint } from './types'

type TrendCardProps = {
  eyebrow: string
  title: string
  description: string
  points: TrendDisplayPoint[]
  metricLabel: 'revenue' | 'orders'
  display: 'bars' | 'graph'
}

export function TrendCard({ eyebrow, title, description, points, metricLabel, display }: TrendCardProps) {
  const values = points.map((point) => getTrendPointValue(point, metricLabel))
  const total = values.reduce((sum, value) => sum + value, 0)
  const peakIndex = values.reduce((peak, value, index) => value > values[peak] ? index : peak, 0)
  const peak = points[peakIndex]

  return (
    <SectionCard>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
        <TrendChart points={points} metricLabel={metricLabel} hourly={display === 'bars'} title={title} />
        {display === 'graph' ? (
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <SummaryRow className="text-sm"><span>Total</span><strong>{getTrendValueLabel(total, metricLabel)}</strong></SummaryRow>
            <SummaryRow className="text-sm">
              <span>Peak</span>
              <strong>{peak ? `${peak.label} - ${getTrendValueLabel(values[peakIndex], metricLabel)}` : 'None'}</strong>
            </SummaryRow>
          </div>
        ) : null}
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-[var(--muted)]">View {title.toLowerCase()} data</summary>
          <table className="mt-2 w-full">
            <caption className="sr-only">{title}</caption>
            <thead><tr><th scope="col" className="text-left">Period</th><th scope="col" className="text-right">{metricLabel === 'revenue' ? 'Sales' : 'Orders'}</th></tr></thead>
            <tbody>{points.map((point, index) => (
              <tr key={point.key}><th scope="row" className="text-left font-normal">{point.label}</th><td className="text-right">{getTrendValueLabel(values[index], metricLabel)}</td></tr>
            ))}</tbody>
          </table>
        </details>
      </div>
    </SectionCard>
  )
}

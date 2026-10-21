'use client'

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import { getTrendPointValue, getTrendValueLabel } from './helpers'
import type { TrendDisplayPoint } from './types'

type TrendChartProps = {
  points: TrendDisplayPoint[]
  metricLabel: 'revenue' | 'orders'
  hourly: boolean
  title: string
}

const axisStyle = { fill: 'var(--muted)', fontSize: 11 }
const tooltipStyle = {
  background: 'var(--panel-strong)', border: '1px solid var(--border)',
  borderRadius: 8, color: 'var(--text)'
}

export function TrendChart({ points, metricLabel, hourly, title }: TrendChartProps) {
  const data = points.map((point) => ({
    key: point.key, label: point.label, value: getTrendPointValue(point, metricLabel)
  }))
  const formatValue = (value: number) => getTrendValueLabel(value, metricLabel)

  if (!points.length) {
    return <p className="text-sm text-[var(--muted)]">No trend data for this range.</p>
  }

  const height = 260
  const tooltip = (
    <Tooltip
      formatter={(value) => [formatValue(Number(value)), metricLabel === 'revenue' ? 'Sales' : 'Orders']}
      contentStyle={tooltipStyle}
      labelStyle={{ color: 'var(--muted)' }}
      itemStyle={{ color: 'var(--text)' }}
      cursor={{ stroke: 'var(--border)', fill: 'rgb(var(--accent-rgb) / 0.08)' }}
    />
  )

  return (
    <div aria-label={`${title} chart`} className="max-h-[520px] overflow-y-auto">
      <div style={{ height }} className="min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 360, height }}>
          {metricLabel === 'revenue' || hourly ? (
            <AreaChart data={data} accessibilityLayer margin={{ top: 12, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axisStyle} tickLine={false} minTickGap={24} />
              <YAxis tick={axisStyle} tickLine={false} width={metricLabel === 'revenue' ? 76 : 40} allowDecimals={metricLabel === 'revenue'} tickFormatter={formatValue} domain={[0, 'auto']} />
              {tooltip}
              <Area dataKey="value" type="linear" stroke="var(--accent)" strokeWidth={2}
                fill="rgb(var(--accent-rgb) / 0.12)" dot={{ r: 3 }} isAnimationActive={false} />
            </AreaChart>
          ) : (
            <BarChart data={data} accessibilityLayer
              margin={{ top: 12, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axisStyle} tickLine={false} minTickGap={24} />
              <YAxis width={40} tick={axisStyle} tickLine={false} allowDecimals={false} domain={[0, 'auto']} />
              {tooltip}
              <Bar dataKey="value" fill="var(--accent)" maxBarSize={24} isAnimationActive={false}
                radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  )
}

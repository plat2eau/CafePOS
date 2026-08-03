import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import {
  getTrendPointValue,
  getTrendValueLabel,
  getXAxisLabels,
  renderBarWidth
} from './helpers'
import type { TrendDisplayPoint } from './types'

type TrendCardProps = {
  eyebrow: string
  title: string
  description: string
  points: TrendDisplayPoint[]
  metricLabel: 'revenue' | 'orders'
  display: 'bars' | 'graph'
}

export function TrendCard({
  eyebrow,
  title,
  description,
  points,
  metricLabel,
  display
}: TrendCardProps) {
  const values = points.map((point) => getTrendPointValue(point, metricLabel))
  const maxValue = values.length > 0 ? Math.max(...values) : 0

  return (
    <SectionCard>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>

      {display === 'graph' ? <TrendGraph points={points} metricLabel={metricLabel} /> : null}

      <div className="contentStack">
        {display === 'bars' ? points.map((point) => {
          const value = getTrendPointValue(point, metricLabel)

          return (
            <div
              key={point.key}
              className="grid grid-cols-[96px_minmax(0,1fr)_76px] items-center gap-3"
            >
              <span className="text-sm text-[var(--muted)]">{point.label}</span>
              <div className="h-3 rounded-full bg-[rgb(var(--accent-rgb)/0.12)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: renderBarWidth(value, maxValue) }}
                />
              </div>
              <strong className="text-right text-sm">
                {getTrendValueLabel(value, metricLabel)}
              </strong>
            </div>
          )
        }) : null}
      </div>
    </SectionCard>
  )
}

type TrendGraphProps = {
  points: TrendDisplayPoint[]
  metricLabel: 'revenue' | 'orders'
}

function TrendGraph({ points, metricLabel }: TrendGraphProps) {
  const values = points.map((point) => getTrendPointValue(point, metricLabel))
  const maxValue = Math.max(...values, 0)
  const totalValue = values.reduce((sum, value) => sum + value, 0)
  const peakIndex = values.reduce((peak, value, index) => (value > values[peak] ? index : peak), 0)
  const peakPoint = points[peakIndex] ?? null
  const chart = {
    width: 360,
    height: 220,
    left: 34,
    right: 18,
    top: 20,
    bottom: 172
  }
  const chartWidth = chart.width - chart.left - chart.right
  const chartHeight = chart.bottom - chart.top
  const getX = (index: number) =>
    points.length <= 1
      ? chart.left + chartWidth / 2
      : chart.left + (index / (points.length - 1)) * chartWidth
  const getY = (value: number) =>
    maxValue <= 0 ? chart.bottom : chart.bottom - (value / maxValue) * chartHeight
  const coordinates = values.map((value, index) => ({
    x: getX(index),
    y: getY(value),
    value,
    point: points[index]
  }))
  const linePath = coordinates
    .map((coordinate, index) => `${index === 0 ? 'M' : 'L'} ${coordinate.x} ${coordinate.y}`)
    .join(' ')
  const areaPath =
    coordinates.length > 0
      ? [
        `M ${coordinates[0].x} ${chart.bottom}`,
        ...coordinates.map((coordinate) => `L ${coordinate.x} ${coordinate.y}`),
        `L ${coordinates[coordinates.length - 1].x} ${chart.bottom}`,
        'Z'
      ].join(' ')
      : ''
  const barWidth = Math.max(8, Math.min(24, (chartWidth / Math.max(points.length, 1)) * 0.52))
  const xAxisLabels = getXAxisLabels(points)

  return (
    <div className="relative z-20 mt-4 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <svg
        role="img"
        aria-label={`${metricLabel === 'revenue' ? 'Daily sales' : 'Daily orders'} graph`}
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="h-auto w-full overflow-visible"
      >
        <TrendGrid chart={chart} chartHeight={chartHeight} />

        {metricLabel === 'revenue' && areaPath ? (
          <path d={areaPath} fill="rgb(var(--accent-rgb) / 0.12)" />
        ) : null}

        {metricLabel === 'revenue' && linePath ? (
          <path d={linePath} fill="none" stroke="var(--accent)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
        ) : null}

        {metricLabel === 'orders'
          ? coordinates.map((coordinate) => (
            <g key={coordinate.point.key}>
              <rect
                x={coordinate.x - barWidth / 2}
                y={coordinate.y}
                width={barWidth}
                height={Math.max(2, chart.bottom - coordinate.y)}
                rx="4"
                fill="var(--accent)"
              />
            </g>
          ))
          : coordinates.map((coordinate) => (
            <g key={coordinate.point.key}>
              <circle
                cx={coordinate.x}
                cy={coordinate.y}
                r="4"
                fill="var(--panel-strong)"
                stroke="var(--accent)"
                strokeWidth="2"
              />
            </g>
          ))}

        {xAxisLabels.map((point) => (
          <text
            key={`${point.key}-${point.index}`}
            x={getX(point.index)}
            y={chart.bottom + 24}
            textAnchor={point.index === 0 ? 'start' : point.index === points.length - 1 ? 'end' : 'middle'}
            fill="var(--muted)"
            fontSize="11"
          >
            {point.label}
          </text>
        ))}

        {coordinates.map((coordinate) => (
          <TrendTooltipTrigger
            key={`tooltip-${coordinate.point.key}`}
            coordinate={coordinate}
            metricLabel={metricLabel}
            chart={chart}
            barWidth={barWidth}
          />
        ))}
      </svg>

      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <SummaryRow className="text-sm">
          <span>Total</span>
          <strong>{getTrendValueLabel(totalValue, metricLabel)}</strong>
        </SummaryRow>
        <SummaryRow className="text-sm">
          <span>Peak</span>
          <strong>
            {peakPoint ? `${peakPoint.label} - ${getTrendValueLabel(values[peakIndex] ?? 0, metricLabel)}` : 'None'}
          </strong>
        </SummaryRow>
      </div>
    </div>
  )
}

type ChartBounds = {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
}

function TrendGrid({ chart, chartHeight }: { chart: ChartBounds; chartHeight: number }) {
  return (
    <>
      <line
        x1={chart.left}
        y1={chart.bottom}
        x2={chart.width - chart.right}
        y2={chart.bottom}
        stroke="rgb(var(--accent-rgb) / 0.24)"
        strokeWidth="1"
      />
      {[0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = chart.bottom - chartHeight * ratio

        return (
          <line
            key={ratio}
            x1={chart.left}
            y1={y}
            x2={chart.width - chart.right}
            y2={y}
            stroke="rgb(var(--accent-rgb) / 0.12)"
            strokeWidth="1"
          />
        )
      })}
    </>
  )
}

type TrendCoordinate = {
  x: number
  y: number
  value: number
  point: TrendDisplayPoint
}

type TrendTooltipTriggerProps = {
  coordinate: TrendCoordinate
  metricLabel: 'revenue' | 'orders'
  chart: ChartBounds
  barWidth: number
}

function TrendTooltipTrigger({
  coordinate,
  metricLabel,
  chart,
  barWidth
}: TrendTooltipTriggerProps) {
  return (
    <g className="group outline-none" tabIndex={0}>
      {metricLabel === 'orders' ? (
        <rect
          x={coordinate.x - Math.max(18, barWidth)}
          y={chart.top}
          width={Math.max(36, barWidth * 2)}
          height={chart.bottom - chart.top}
          fill="transparent"
        />
      ) : (
        <circle cx={coordinate.x} cy={coordinate.y} r="12" fill="transparent" />
      )}
      <TrendTooltip coordinate={coordinate} metricLabel={metricLabel} chart={chart} />
    </g>
  )
}

function TrendTooltip({
  coordinate,
  metricLabel,
  chart
}: {
  coordinate: TrendCoordinate
  metricLabel: 'revenue' | 'orders'
  chart: ChartBounds
}) {
  const tooltip = {
    width: metricLabel === 'revenue' ? 106 : 92,
    height: 42
  }
  const x = Math.min(
    Math.max(chart.left, coordinate.x - tooltip.width / 2),
    chart.width - chart.right - tooltip.width
  )
  const y = Math.max(8, coordinate.y - tooltip.height - 12)
  const valueLabel =
    metricLabel === 'orders'
      ? `Orders: ${coordinate.value}`
      : `Sale: ${getTrendValueLabel(coordinate.value, metricLabel)}`

  return (
    <g className="pointer-events-none opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100">
      <rect
        x={x}
        y={y}
        width={tooltip.width}
        height={tooltip.height}
        rx="8"
        fill="var(--panel-strong)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x={x + 10} y={y + 17} fill="var(--text)" fontSize="12" fontWeight="700">
        {valueLabel}
      </text>
      <text x={x + 10} y={y + 32} fill="var(--muted)" fontSize="11" fontWeight="600">
        {coordinate.point.label}
      </text>
    </g>
  )
}

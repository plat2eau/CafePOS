import { toPrice } from './helpers'

type OrdersSummaryCardsProps = {
  summary: {
    totalCents: number
    tableSessionCount: number
    tableTotalCents: number
    outCheckCount: number
    outCheckTotalCents: number
  }
}

export function OrdersSummaryCards({ summary }: OrdersSummaryCardsProps) {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      <SummaryCard label="Table sessions" value={summary.tableSessionCount} detail={toPrice(summary.tableTotalCents)} />
      <SummaryCard label="Out checks" value={summary.outCheckCount} detail={toPrice(summary.outCheckTotalCents)} />
      <SummaryCard
        label="Today total"
        value={toPrice(summary.totalCents)}
        detail={`${summary.tableSessionCount + summary.outCheckCount} check${summary.tableSessionCount + summary.outCheckCount === 1 ? '' : 's'}`}
      />
    </div>
  )
}

function SummaryCard({
  label,
  value,
  detail
}: {
  label: string
  value: number | string
  detail: string
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <p className="finePrint">{label}</p>
      <strong className="text-2xl">{value}</strong>
      <p className="finePrint">{detail}</p>
    </div>
  )
}

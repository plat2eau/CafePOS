import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AdminDashboardData } from '@/lib/admin-data'

const exports = [
  {
    description: 'Order status, table, guest, totals, and timestamps for this cafe.',
    href: '/api/admin/exports/orders.csv',
    label: 'Orders CSV'
  },
  {
    description: 'Purchase ledger rows with vendor, item, quantity, cost, and reference details.',
    href: '/api/admin/exports/purchases.csv',
    label: 'Purchases CSV'
  },
  {
    description: 'Tab accounts with charges, payments, and outstanding balance.',
    href: '/api/admin/exports/tabs.csv',
    label: 'Tabs CSV'
  }
] as const

type DashboardExportsProps = {
  range: AdminDashboardData['range']
}

function buildExportUrl(href: string, range: AdminDashboardData['range']) {
  const params = new URLSearchParams({
    from: range.fromTimestamp.toString(),
    timezone: range.timezone,
    to: range.toTimestamp.toString()
  })

  return `${href}?${params.toString()}`
}

export function DashboardExports({ range }: DashboardExportsProps) {
  return (
    <section className="grid" aria-labelledby="dashboard-exports-title">
      <div className="sectionCard">
        <div className="contentStack">
          <div>
            <p className="eyebrow">Exports</p>
            <h2 id="dashboard-exports-title">Download cafe CSVs</h2>
            <p className="mutedText">
              Export tenant-scoped operational data for reconciliation and reporting.
            </p>
          </div>
          <div className="compactGrid">
            {exports.map((item) => (
              <article className="metricCard" key={item.href}>
                <div className="contentStack">
                  <div>
                    <p className="eyebrow">CSV</p>
                    <h3>{item.label}</h3>
                    <p className="mutedText">{item.description}</p>
                  </div>
                  <Button asChild variant="secondary">
                    <a href={buildExportUrl(item.href, range)}>
                      <Download aria-hidden="true" className="size-4" />
                      Download
                    </a>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

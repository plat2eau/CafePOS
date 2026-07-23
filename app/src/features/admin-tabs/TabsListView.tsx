import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminTabsData } from '@/lib/admin-data'
import { toPrice } from './helpers'

type TabsListViewProps = {
  data?: AdminTabsData
  totalDue: number
  onOpenCreate: () => void
}

export function TabsListView({ data, totalDue, onOpenCreate }: TabsListViewProps) {
  return (
    <>
      <div className="adminConsoleHeader">
        <div className="heroHeader compact">
          <p className="eyebrow">Tabs</p>
          <h1>Customer tabs</h1>
          <p className="lead">Track customer dues transferred from table sessions and out-checks.</p>
        </div>
        <Button type="button" onClick={onOpenCreate}>
          New tab
        </Button>
      </div>

      <div className="compactGrid">
        <SectionCard>
          <p className="eyebrow">Open tabs</p>
          <h2>{data?.tabs.length ?? 0}</h2>
        </SectionCard>
        <SectionCard>
          <p className="eyebrow">Total due</p>
          <h2>{toPrice(totalDue)}</h2>
        </SectionCard>
      </div>

      <SectionCard>
        <div className="purchaseLedgerGrid">
          {data?.tabs.length === 0 ? (
            <p className="finePrint">No tab accounts yet.</p>
          ) : (
            data?.tabs.map((tab) => (
              <Link className="tabAccountCard" key={tab.id} href={`/admin/tabs/${tab.id}`}>
                <div>
                  <p className="eyebrow">Tab account</p>
                  <h2>{tab.name}</h2>
                  <p className="finePrint">{tab.phone}</p>
                </div>
                <div className="dialogSummary">
                  <SummaryRow variant="total">
                    <span>Due</span>
                    <strong>{toPrice(tab.due_cents)}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>Orders</span>
                    <strong>{tab.total_orders}</strong>
                  </SummaryRow>
                  <SummaryRow>
                    <span>Last payment</span>
                    <strong>{tab.last_payment_cents === null ? 'None' : toPrice(tab.last_payment_cents)}</strong>
                  </SummaryRow>
                </div>
              </Link>
            ))
          )}
        </div>
      </SectionCard>
    </>
  )
}

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import type { AdminTabDetailData } from '@/lib/admin-data'
import { formatDateTime, toPrice } from './helpers'

type TabDetailViewProps = {
  detail: AdminTabDetailData
  onOpenPayment: () => void
}

export function TabDetailView({ detail, onOpenPayment }: TabDetailViewProps) {
  return (
    <>
      <div className="heroHeader compact">
        <Link className="backLink" href="/admin/tabs">
          Back to tabs
        </Link>
        <div className="adminConsoleHeader">
          <div>
            <p className="eyebrow">Tab Account</p>
            <h1>{detail.tab.name}</h1>
            <p className="lead">{detail.tab.phone}</p>
          </div>
          <Button type="button" disabled={detail.tab.due_cents <= 0} onClick={onOpenPayment}>
            Clear tab
          </Button>
        </div>
      </div>

      <TabDetailMetrics detail={detail} />

      <div className="grid">
        <TabChargesCard detail={detail} />
        <TabPaymentsCard detail={detail} />
      </div>
    </>
  )
}

function TabDetailMetrics({ detail }: { detail: AdminTabDetailData }) {
  return (
    <div className="compactGrid">
      <SectionCard>
        <p className="eyebrow">Remaining</p>
        <h2>{toPrice(detail.tab.due_cents)}</h2>
      </SectionCard>
      <SectionCard>
        <p className="eyebrow">Total orders</p>
        <h2>{detail.tab.total_orders}</h2>
      </SectionCard>
      <SectionCard>
        <p className="eyebrow">Last payment</p>
        <h2>{detail.tab.last_payment_cents === null ? 'None' : toPrice(detail.tab.last_payment_cents)}</h2>
        <p className="finePrint">{formatDateTime(detail.tab.last_payment_at)}</p>
      </SectionCard>
    </div>
  )
}

function TabChargesCard({ detail }: { detail: AdminTabDetailData }) {
  return (
    <SectionCard>
      <div className="mb-4">
        <p className="eyebrow">Charges</p>
        <h2>Orders transferred to tab</h2>
      </div>
      <div className="sectionStack compact">
        {detail.charges.length === 0 ? (
          <p className="finePrint">No charges have been transferred yet.</p>
        ) : (
          detail.charges.map((charge) => (
            <SummaryRow key={charge.id}>
              <span>
                {charge.source_type === 'table_session' ? 'Table session' : 'Out check'} - {charge.order_count} order{charge.order_count === 1 ? '' : 's'}
                <br />
                <span className="finePrint">{formatDateTime(charge.created_at)}</span>
              </span>
              <strong>{toPrice(charge.amount_cents)}</strong>
            </SummaryRow>
          ))
        )}
      </div>
    </SectionCard>
  )
}

function TabPaymentsCard({ detail }: { detail: AdminTabDetailData }) {
  return (
    <SectionCard>
      <div className="mb-4">
        <p className="eyebrow">Payments</p>
        <h2>Tab payment history</h2>
      </div>
      <div className="sectionStack compact">
        {detail.payments.length === 0 ? (
          <p className="finePrint">No payments recorded yet.</p>
        ) : (
          detail.payments.map((payment) => (
            <SummaryRow key={payment.id}>
              <span>{formatDateTime(payment.created_at)}</span>
              <strong>{toPrice(payment.amount_cents)}</strong>
            </SummaryRow>
          ))
        )}
      </div>
    </SectionCard>
  )
}

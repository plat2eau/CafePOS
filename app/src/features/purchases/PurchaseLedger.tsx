import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { SummaryRow } from '@/components/ui/summary-row'
import { SurfaceCard } from '@/components/ui/surface-card'
import type { AdminPurchase } from '@/lib/admin-data'
import { formatDate, formatDateTime, formatStatus, toPrice } from './helpers'
import type { RemovePurchaseTarget } from './types'

type PurchaseLedgerProps = {
  purchases: AdminPurchase[]
  onEditPurchase: (purchase: AdminPurchase) => void
  onRemovePurchase: (target: RemovePurchaseTarget) => void
}

export function PurchaseLedger({
  purchases,
  onEditPurchase,
  onRemovePurchase
}: PurchaseLedgerProps) {
  return (
    <div className="grid gap-4">
      <SectionCard>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Purchase Ledger</p>
            <h2>Recent purchases</h2>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {purchases.length === 0 ? (
            <p className="finePrint">No purchases recorded yet.</p>
          ) : (
            purchases.map((purchase) => (
              <PurchaseLedgerCard
                key={purchase.id}
                purchase={purchase}
                onEditPurchase={onEditPurchase}
                onRemovePurchase={onRemovePurchase}
              />
            ))
          )}
        </div>
      </SectionCard>
    </div>
  )
}

type PurchaseLedgerCardProps = {
  purchase: AdminPurchase
  onEditPurchase: (purchase: AdminPurchase) => void
  onRemovePurchase: (target: RemovePurchaseTarget) => void
}

function PurchaseLedgerCard({
  purchase,
  onEditPurchase,
  onRemovePurchase
}: PurchaseLedgerCardProps) {
  return (
    <SurfaceCard>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{purchase.vendor_name}</h3>
            <StatusBadge variant={purchase.payment_status === 'paid' ? 'default' : 'secondary'}>
              {formatStatus(purchase.payment_status)}
            </StatusBadge>
          </div>
          <p className="finePrint">
            {formatDate(purchase.purchase_date)}
            {purchase.invoice_number ? ` - Invoice ${purchase.invoice_number}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          <strong>{toPrice(purchase.total_cents)}</strong>
          <Button
            className="size-9 rounded-full text-lg leading-none"
            size="icon"
            variant="secondary"
            type="button"
            aria-label={`Edit purchase from ${purchase.vendor_name}`}
            title="Edit purchase"
            onClick={() => onEditPurchase(purchase)}
          >
            Edit
          </Button>
          <Button
            className="size-9 rounded-full text-lg leading-none"
            size="icon"
            variant="secondary"
            type="button"
            aria-label={`Remove purchase from ${purchase.vendor_name}`}
            title="Remove purchase"
            onClick={() =>
              onRemovePurchase({
                id: purchase.id,
                vendorName: purchase.vendor_name,
                totalCents: purchase.total_cents
              })
            }
          >
            X
          </Button>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {purchase.lines.map((line) => (
          <SummaryRow className="text-sm" key={line.id}>
            <span>
              {line.item_name} - {line.quantity} {line.unit} - {toPrice(line.unit_price_cents)}/{line.unit}
            </span>
            <span>{toPrice(line.line_total_cents)}</span>
          </SummaryRow>
        ))}
        <SummaryRow className="text-sm">
          <span>Updated</span>
          <span>{formatDateTime(purchase.updated_at)}</span>
        </SummaryRow>
      </div>
    </SurfaceCard>
  )
}

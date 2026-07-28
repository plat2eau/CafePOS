'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import type { AdminPurchase } from '@/lib/admin-data'
import { formatDate, formatStatus, toPrice } from './helpers'
import type { RemovePurchaseTarget } from './types'

type PurchaseLedgerProps = {
  purchases: AdminPurchase[]
  onCreatePurchase: () => void
  onEditPurchase: (purchase: AdminPurchase) => void
  onRemovePurchase: (target: RemovePurchaseTarget) => void
}

export function PurchaseLedger({
  onCreatePurchase,
  purchases,
  onEditPurchase,
  onRemovePurchase
}: PurchaseLedgerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(purchases[0]?.id ?? null)
  const selectedPurchase = purchases.find((purchase) => purchase.id === selectedId) ?? null

  function removeSelectedPurchase() {
    if (!selectedPurchase) {
      return
    }

    onRemovePurchase({
      id: selectedPurchase.id,
      vendorName: selectedPurchase.vendor_name,
      totalCents: selectedPurchase.total_cents
    })
  }

  return (
    <div className="grid gap-4">
      <SectionCard>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Purchase Ledger</p>
            <h2>Purchases</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={onCreatePurchase}>
              Add purchase
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!selectedPurchase}
              onClick={() => selectedPurchase ? onEditPurchase(selectedPurchase) : undefined}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!selectedPurchase}
              onClick={removeSelectedPurchase}
            >
              Delete
            </Button>
          </div>
        </div>

        {purchases.length === 0 ? (
          <p className="finePrint">No purchases recorded yet.</p>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Vendor</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.map((purchase) => (
                  <TableRow key={purchase.id} data-state={selectedId === purchase.id ? 'selected' : undefined}>
                    <TableCell>
                      <input
                        type="radio"
                        name="selectedPurchase"
                        checked={selectedId === purchase.id}
                        aria-label={`Select purchase from ${purchase.vendor_name}`}
                        onChange={() => setSelectedId(purchase.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex min-w-[180px] flex-col gap-1">
                        <strong>{purchase.vendor_name}</strong>
                        {purchase.invoice_number ? (
                          <span className="text-sm text-muted-foreground">Invoice {purchase.invoice_number}</span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>{formatDate(purchase.purchase_date)}</TableCell>
                    <TableCell>
                      <StatusBadge variant={purchase.payment_status === 'paid' ? 'default' : 'secondary'}>
                        {formatStatus(purchase.payment_status)}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>{purchase.lines.length}</TableCell>
                    <TableCell className="text-right font-semibold">{toPrice(purchase.total_cents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

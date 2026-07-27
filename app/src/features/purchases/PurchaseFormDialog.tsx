import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SummaryRow } from '@/components/ui/summary-row'
import { Textarea } from '@/components/ui/textarea'
import type { AdminPurchaseItem, AdminVendor } from '@/lib/admin-data'
import {
  purchasePaymentMethods,
  purchasePaymentStatuses,
  purchaseUnits,
  type PurchasePaymentMethod,
  type PurchasePaymentStatus,
  type PurchaseUnit
} from '@/lib/purchase-options'
import {
  centsToInput,
  formatStatus,
  getLineTotalCents,
  getLineUnitPriceCents,
  getLineUnitPriceLabel,
  toPrice
} from './helpers'
import type { PurchaseDraft, PurchaseLineDraft } from './types'

const EMPTY_SELECT_VALUE = '__empty__'

type PurchaseFormDialogProps = {
  open: boolean
  draft: PurchaseDraft
  activeVendors: AdminVendor[]
  activePurchaseItems: AdminPurchaseItem[]
  totals: {
    subtotalCents: number
    taxCents: number
    discountCents: number
    totalCents: number
  }
  isSaving: boolean
  onClose: () => void
  onDraftChange: (updates: Partial<PurchaseDraft>) => void
  onLineChange: (localId: string, updates: Partial<PurchaseLineDraft>) => void
  onAddLine: () => void
  onRemoveLine: (localId: string) => void
  onSave: () => void
}

export function PurchaseFormDialog({
  open,
  draft,
  activeVendors,
  activePurchaseItems,
  totals,
  isSaving,
  onClose,
  onDraftChange,
  onLineChange,
  onAddLine,
  onRemoveLine,
  onSave
}: PurchaseFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent className="w-[min(980px,calc(100vw-24px))]">
        <DialogHeader>
          <DialogTitle>{draft.editingPurchaseId ? 'Edit purchase' : 'Add purchase'}</DialogTitle>
          <DialogDescription>Record vendor bill details, line items, and payment status.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField>
              <FormLabel htmlFor="purchase-vendor">Vendor</FormLabel>
              <Select
                value={draft.vendorId || EMPTY_SELECT_VALUE}
                onValueChange={(value) => onDraftChange({ vendorId: value === EMPTY_SELECT_VALUE ? '' : value })}
              >
                <SelectTrigger id="purchase-vendor">
                  <SelectValue placeholder="Choose vendor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={EMPTY_SELECT_VALUE}>Choose vendor</SelectItem>
                  {activeVendors.map((vendor) => (
                    <SelectItem key={vendor.id} value={vendor.id}>{vendor.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FieldInput id="purchase-date" label="Date" type="date" value={draft.purchaseDate} onChange={(purchaseDate) => onDraftChange({ purchaseDate })} />
            <FieldInput id="purchase-invoice" label="Invoice" type="text" placeholder="Optional" value={draft.invoiceNumber} onChange={(invoiceNumber) => onDraftChange({ invoiceNumber })} />
            <FormField>
              <FormLabel htmlFor="purchase-status">Payment status</FormLabel>
              <Select
                value={draft.paymentStatus}
                onValueChange={(value) => onDraftChange({ paymentStatus: value as PurchasePaymentStatus })}
              >
                <SelectTrigger id="purchase-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {purchasePaymentStatuses.map((status) => (
                    <SelectItem key={status} value={status}>{formatStatus(status)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField>
              <FormLabel htmlFor="purchase-method">Payment method</FormLabel>
              <Select
                value={draft.paymentMethod || EMPTY_SELECT_VALUE}
                onValueChange={(value) =>
                  onDraftChange({ paymentMethod: value === EMPTY_SELECT_VALUE ? '' : value as PurchasePaymentMethod })
                }
              >
                <SelectTrigger id="purchase-method">
                  <SelectValue placeholder="Not set" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={EMPTY_SELECT_VALUE}>Not set</SelectItem>
                  {purchasePaymentMethods.map((method) => (
                    <SelectItem key={method} value={method}>{formatStatus(method)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="space-y-3">
            {draft.lines.map((line, index) => (
              <div key={line.localId} className="rounded-2xl border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_0.75fr_0.8fr_0.9fr_0.9fr_auto] sm:items-end">
                  <FormField>
                    <FormLabel htmlFor={`purchase-line-item-${line.localId}`}>Item</FormLabel>
                    <Select
                      value={line.purchaseItemId || EMPTY_SELECT_VALUE}
                      onValueChange={(value) =>
                        onLineChange(line.localId, { purchaseItemId: value === EMPTY_SELECT_VALUE ? '' : value })
                      }
                    >
                      <SelectTrigger id={`purchase-line-item-${line.localId}`}>
                        <SelectValue placeholder="Choose item" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={EMPTY_SELECT_VALUE}>Choose item</SelectItem>
                        {activePurchaseItems.map((purchaseItem) => (
                          <SelectItem key={purchaseItem.id} value={purchaseItem.id}>{purchaseItem.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FieldInput id={`purchase-line-quantity-${line.localId}`} label="Bought qty" type="number" value={line.quantity} onChange={(quantity) => onLineChange(line.localId, { quantity })} inputMode="decimal" min="0" step="0.001" />
                  <FormField>
                    <FormLabel htmlFor={`purchase-line-unit-${line.localId}`}>Unit</FormLabel>
                    <Select
                      value={line.unit}
                      onValueChange={(value) => onLineChange(line.localId, { unit: value as PurchaseUnit })}
                    >
                      <SelectTrigger id={`purchase-line-unit-${line.localId}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {purchaseUnits.map((unit) => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FieldInput
                    id={`purchase-line-total-${line.localId}`}
                    label="Total price"
                    type="number"
                    value={line.totalPrice}
                    onChange={(totalPrice) => onLineChange(line.localId, {
                      totalPrice,
                      unitPrice: centsToInput(getLineUnitPriceCents({ ...line, totalPrice }) ?? 0)
                    })}
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                  />
                  <FormField>
                    <FormLabel>Unit price</FormLabel>
                    <Badge variant="meta">{getLineUnitPriceLabel(line)}</Badge>
                  </FormField>
                  <Button type="button" variant="secondary" size="sm" disabled={draft.lines.length === 1} onClick={() => onRemoveLine(line.localId)}>
                    Remove
                  </Button>
                </div>
                <p className="finePrint mt-2">Line {index + 1}: {toPrice(getLineTotalCents(line) ?? 0)}</p>
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={onAddLine}>Add line</Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FieldInput id="purchase-tax" label="Tax" type="number" value={draft.tax} onChange={(tax) => onDraftChange({ tax })} inputMode="decimal" min="0" step="0.01" />
            <FieldInput id="purchase-discount" label="Discount" type="number" value={draft.discount} onChange={(discount) => onDraftChange({ discount })} inputMode="decimal" min="0" step="0.01" />
          </div>

          <FormField>
            <FormLabel htmlFor="purchase-notes">Notes</FormLabel>
            <Textarea id="purchase-notes" rows={3} value={draft.notes} onChange={(event) => onDraftChange({ notes: event.target.value })} />
          </FormField>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
            <SummaryRow><span>Subtotal</span><strong>{toPrice(totals.subtotalCents)}</strong></SummaryRow>
            <SummaryRow><span>Tax</span><span>{toPrice(totals.taxCents)}</span></SummaryRow>
            <SummaryRow><span>Discount</span><span>{toPrice(totals.discountCents)}</span></SummaryRow>
            <SummaryRow variant="total"><span>Total</span><strong>{toPrice(totals.totalCents)}</strong></SummaryRow>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="secondary" size="form" onClick={onClose}>
              {draft.editingPurchaseId ? 'Cancel edit' : 'Cancel'}
            </Button>
            <LoadingButton type="button" size="form" loading={isSaving} loadingLabel="Saving purchase..." onClick={onSave}>
              {draft.editingPurchaseId ? 'Update purchase' : 'Save purchase'}
            </LoadingButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type FieldInputProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type: string
  placeholder?: string
  inputMode?: 'decimal'
  min?: string
  step?: string
}

function FieldInput({ id, label, value, onChange, type, placeholder, inputMode, min, step }: FieldInputProps) {
  return (
    <FormField>
      <FormLabel htmlFor={id}>{label}</FormLabel>
      <Input id={id} type={type} placeholder={placeholder} value={value} inputMode={inputMode} min={min} step={step} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  )
}

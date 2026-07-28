import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementFormField
} from '@/features/management-ui'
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
    <ManagementDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      title={draft.editingPurchaseId ? 'Edit purchase' : 'Add purchase'}
      description="Record vendor bill details, line items, and payment status."
      size="wide"
    >
        <div className="flex min-h-full flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <ManagementFormField
              htmlFor="purchase-vendor"
              label="Vendor"
              description="Choose who issued this bill."
            >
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
            </ManagementFormField>
            <FieldInput id="purchase-date" label="Date" description="Date shown in the purchase ledger." type="date" value={draft.purchaseDate} onChange={(purchaseDate) => onDraftChange({ purchaseDate })} />
            <FieldInput id="purchase-invoice" label="Invoice" description="Optional invoice reference." type="text" placeholder="Optional" value={draft.invoiceNumber} onChange={(invoiceNumber) => onDraftChange({ invoiceNumber })} />
            <ManagementFormField
              htmlFor="purchase-status"
              label="Payment status"
              description="Track whether this bill is paid."
            >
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
            </ManagementFormField>
            <ManagementFormField
              htmlFor="purchase-method"
              label="Payment method"
              description="Optional method used for payment."
            >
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
            </ManagementFormField>
          </div>

          <div className="space-y-3">
            {draft.lines.map((line, index) => (
              <div key={line.localId} className="rounded-2xl border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_0.75fr_0.8fr_0.9fr_0.9fr_auto] xl:items-end">
                  <ManagementFormField
                    htmlFor={`purchase-line-item-${line.localId}`}
                    label="Item"
                    description="Purchased inventory item."
                  >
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
                  </ManagementFormField>
                  <FieldInput id={`purchase-line-quantity-${line.localId}`} label="Bought qty" description="Quantity received from vendor." type="number" value={line.quantity} onChange={(quantity) => onLineChange(line.localId, { quantity })} inputMode="decimal" min="0" step="0.001" />
                  <ManagementFormField
                    htmlFor={`purchase-line-unit-${line.localId}`}
                    label="Unit"
                    description="Measurement used for quantity."
                  >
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
                  </ManagementFormField>
                  <FieldInput
                    id={`purchase-line-total-${line.localId}`}
                    label="Total price"
                    description="Total cost for this line."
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
                  <ManagementFormField label="Unit price" description="Calculated from quantity and total.">
                    <Badge variant="meta">{getLineUnitPriceLabel(line)}</Badge>
                  </ManagementFormField>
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
            <FieldInput id="purchase-tax" label="Tax" description="Additional tax amount in rupees." type="number" value={draft.tax} onChange={(tax) => onDraftChange({ tax })} inputMode="decimal" min="0" step="0.01" />
            <FieldInput id="purchase-discount" label="Discount" description="Discount amount applied to the bill." type="number" value={draft.discount} onChange={(discount) => onDraftChange({ discount })} inputMode="decimal" min="0" step="0.01" />
          </div>

          <ManagementFormField
            htmlFor="purchase-notes"
            label="Notes"
            description="Optional internal notes about this purchase."
          >
            <Textarea id="purchase-notes" rows={3} value={draft.notes} onChange={(event) => onDraftChange({ notes: event.target.value })} />
          </ManagementFormField>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
            <SummaryRow><span>Subtotal</span><strong>{toPrice(totals.subtotalCents)}</strong></SummaryRow>
            <SummaryRow><span>Tax</span><span>{toPrice(totals.taxCents)}</span></SummaryRow>
            <SummaryRow><span>Discount</span><span>{toPrice(totals.discountCents)}</span></SummaryRow>
            <SummaryRow variant="total"><span>Total</span><strong>{toPrice(totals.totalCents)}</strong></SummaryRow>
          </div>

          <ManagementDrawerFooter>
            <Button type="button" variant="secondary" size="form" onClick={onClose}>
              {draft.editingPurchaseId ? 'Cancel edit' : 'Cancel'}
            </Button>
            <LoadingButton type="button" size="form" loading={isSaving} loadingLabel="Saving purchase..." onClick={onSave}>
              {draft.editingPurchaseId ? 'Update purchase' : 'Save purchase'}
            </LoadingButton>
          </ManagementDrawerFooter>
        </div>
    </ManagementDrawer>
  )
}

type FieldInputProps = {
  id: string
  label: string
  description: string
  value: string
  onChange: (value: string) => void
  type: string
  placeholder?: string
  inputMode?: 'decimal'
  min?: string
  step?: string
}

function FieldInput({ id, label, description, value, onChange, type, placeholder, inputMode, min, step }: FieldInputProps) {
  return (
    <ManagementFormField htmlFor={id} label={label} description={description}>
      <Input id={id} type={type} placeholder={placeholder} value={value} inputMode={inputMode} min={min} step={step} onChange={(event) => onChange(event.target.value)} />
    </ManagementFormField>
  )
}

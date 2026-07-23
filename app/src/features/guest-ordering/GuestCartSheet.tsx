import AppOverlaySheet from '@/components/AppOverlaySheet'
import FormActionButton from '@/components/FormActionButton'
import { FlashMessage } from '@/components/ui/flash-message'
import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SummaryRow } from '@/components/ui/summary-row'
import { Textarea } from '@/components/ui/textarea'
import type { PlaceOrderActionState } from '@/app/table/[tableId]/actions'
import { toPrice } from './helpers'
import type { Portion, SelectedOrderItem } from './types'

type GuestCartSheetProps = {
  open: boolean
  orderFormId: string
  selectedItems: SelectedOrderItem[]
  totalCents: number
  note: string
  state: PlaceOrderActionState
  previewMode: boolean
  onOpenChange: (open: boolean) => void
  onNoteChange: (value: string) => void
  onAdjustQuantity: (itemId: string, delta: number) => void
  onAdjustPortionQuantity: (itemId: string, portion: Portion, delta: number) => void
}

export function GuestCartSheet({
  open,
  orderFormId,
  selectedItems,
  totalCents,
  note,
  state,
  previewMode,
  onOpenChange,
  onNoteChange,
  onAdjustQuantity,
  onAdjustPortionQuantity
}: GuestCartSheetProps) {
  return (
    <AppOverlaySheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow="Your cart"
      title="Review your order"
      description="Confirm the selected items, add a note for the cafe, and place the order when you are ready."
    >
      <div className="stack mt-0">
        {selectedItems.length === 0 ? (
          <p>No items selected yet.</p>
        ) : (
          selectedItems.map((item) => (
            <SummaryRow key={item.key}>
              <span>{item.name}</span>
              <div className="flex flex-col items-end gap-2">
                <QuantityStepper
                  value={item.quantity}
                  disabled={previewMode}
                  className="reviewOrderQuantityStepper"
                  decrementLabel={`Remove one ${item.name}`}
                  incrementLabel={`Add one ${item.name}`}
                  onDecrement={() =>
                    item.portion
                      ? onAdjustPortionQuantity(item.itemId, item.portion, -1)
                      : onAdjustQuantity(item.itemId, -1)
                  }
                  onIncrement={() =>
                    item.portion
                      ? onAdjustPortionQuantity(item.itemId, item.portion, 1)
                      : onAdjustQuantity(item.itemId, 1)
                  }
                />
                <strong>{toPrice(item.quantity * item.unitPriceCents)}</strong>
              </div>
            </SummaryRow>
          ))
        )}
      </div>

      <SummaryRow variant="total">
        <span>Total</span>
        <strong>{toPrice(totalCents)}</strong>
      </SummaryRow>

      <div className="formField">
        <label htmlFor="order-note">Note for the cafe</label>
        <Textarea
          id="order-note"
          rows={4}
          placeholder="Extra hot, less sugar, no onions..."
          disabled={previewMode}
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-3">
        <FormActionButton
          form={orderFormId}
          label={previewMode ? 'Preview mode' : 'Place order'}
          loadingLabel="Placing order..."
          disabled={previewMode || selectedItems.length === 0}
        />
        <p className="finePrint">
          {previewMode
            ? 'Admin preview: ordering is disabled in guest view preview mode.'
            : 'Your order will go straight to the cafe team.'}
        </p>
      </div>

      {state.status === 'error' ? (
        <FlashMessage tone="error">{state.message}</FlashMessage>
      ) : null}
    </AppOverlaySheet>
  )
}

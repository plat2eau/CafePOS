import AppOverlaySheet from '@/components/AppOverlaySheet'
import { Button, ButtonSpinner } from '@/components/ui/button'
import { FlashMessage } from '@/components/ui/flash-message'
import { FormField, FormLabel } from '@/components/ui/form'
import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SummaryRow } from '@/components/ui/summary-row'
import { SurfaceCard } from '@/components/ui/surface-card'
import { Textarea } from '@/components/ui/textarea'
import type { PlaceOrderActionState } from '@/features/table-actions/actions'
import { toPrice } from './helpers'
import type { Portion, SelectedOrderItem } from './types'

const reviewQuantityStepperClassName =
  'guestCartQuantityStepper gap-1 p-0.5 [&_.quantityButton]:size-8 [&_.quantityButton]:text-base [&_.quantityValue]:min-w-[1.5ch] [&_.quantityValue]:text-sm'

type GuestCartSheetProps = {
  open: boolean
  selectedItems: SelectedOrderItem[]
  totalCents: number
  note: string
  state: PlaceOrderActionState
  previewMode: boolean
  isSubmitting: boolean
  onOpenChange: (open: boolean) => void
  onNoteChange: (value: string) => void
  onAdjustQuantity: (itemId: string, delta: number) => void
  onAdjustPortionQuantity: (itemId: string, portion: Portion, delta: number) => void
  onPlaceOrder: () => void
}

export function GuestCartSheet({
  open,
  selectedItems,
  totalCents,
  note,
  state,
  previewMode,
  isSubmitting,
  onOpenChange,
  onNoteChange,
  onAdjustQuantity,
  onAdjustPortionQuantity,
  onPlaceOrder
}: GuestCartSheetProps) {
  return (
    <AppOverlaySheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow="Your cart"
      title="Review your order"
      description="Confirm your items, optionally add instructions, and place your order."
      contentClassName="guestCartSheetContent"
      footer={
        <>
          <div className="flex flex-col gap-3">
            <Button
              type="button"
              size="form"
              aria-busy={isSubmitting}
              data-loading={isSubmitting ? 'true' : undefined}
              disabled={previewMode || selectedItems.length === 0 || isSubmitting}
              onClick={onPlaceOrder}
            >
              {isSubmitting ? (
                <>
                  <ButtonSpinner />
                  Placing order...
                </>
              ) : previewMode ? (
                'Preview mode'
              ) : (
                'Place order'
              )}
            </Button>
            <p className="finePrint">
              {previewMode
                ? 'Admin preview: ordering is disabled in guest view preview mode.'
                : 'No payment is required to place an order.'}
            </p>
          </div>

          {state.status === 'error' ? (
            <FlashMessage tone="error">{state.message}</FlashMessage>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {selectedItems.length === 0 ? (
          <p>No items selected yet.</p>
        ) : (
          selectedItems.map((item) => (
            <SurfaceCard key={item.key} className="guestCartReviewCard p-3">
              <SummaryRow>
                <span>{item.name}</span>
                <div className="flex flex-col items-end gap-2">
                  <QuantityStepper
                    value={item.quantity}
                    disabled={previewMode || isSubmitting}
                    className={reviewQuantityStepperClassName}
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
            </SurfaceCard>
          ))
        )}
      </div>

      <SurfaceCard className="guestCartReviewCard p-3">
        <SummaryRow variant="total">
          <span>Total</span>
          <strong>{toPrice(totalCents)}</strong>
        </SummaryRow>
      </SurfaceCard>

      <FormField>
        <FormLabel htmlFor="order-note">Instructions for the cafe (optional)</FormLabel>
        <Textarea
          id="order-note"
          rows={4}
          placeholder="Extra hot, less sugar, no onions..."
          disabled={previewMode}
          readOnly={isSubmitting}
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
        />
      </FormField>
    </AppOverlaySheet>
  )
}

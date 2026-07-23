import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import { SummaryRow } from '@/components/ui/summary-row'
import { toPrice } from './helpers'

type RecordPaymentDialogProps = {
  open: boolean
  dueCents: number
  amount: string
  isPaying: boolean
  onOpenChange: (open: boolean) => void
  onAmountChange: (value: string) => void
  onSubmit: () => void
}

export function RecordPaymentDialog({
  open,
  dueCents,
  amount,
  isPaying,
  onOpenChange,
  onAmountChange,
  onSubmit
}: RecordPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isPaying && onOpenChange(nextOpen)}>
      <DialogContent>
        <DialogHeader>
          <p className="eyebrow">Clear tab</p>
          <DialogTitle>Record tab payment</DialogTitle>
          <DialogDescription>
            Enter the amount received from this customer.
          </DialogDescription>
        </DialogHeader>
        <div className="dialogSummary">
          <SummaryRow>
            <span>Remaining due</span>
            <strong>{toPrice(dueCents)}</strong>
          </SummaryRow>
        </div>
        <div className="formField">
          <label htmlFor="tab-payment-amount">Payment amount</label>
          <Input
            id="tab-payment-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onChange={(event) => onAmountChange(event.target.value)}
          />
        </div>
        <DialogFooter>
          <LoadingButton
            size="form"
            type="button"
            loading={isPaying}
            loadingLabel="Recording..."
            onClick={onSubmit}
          >
            Record payment
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

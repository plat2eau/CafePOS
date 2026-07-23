import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { LoadingButton } from '@/components/ui/loading-button'
import { toPrice } from './helpers'
import type { RemovePurchaseTarget } from './types'

type PurchaseRemoveDialogProps = {
  target: RemovePurchaseTarget | null
  isRemoving: boolean
  onTargetChange: (target: RemovePurchaseTarget | null) => void
  onConfirm: () => void
}

export function PurchaseRemoveDialog({
  target,
  isRemoving,
  onTargetChange,
  onConfirm
}: PurchaseRemoveDialogProps) {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isRemoving) onTargetChange(null)
      }}
    >
      <DialogContent className="w-[min(460px,calc(100vw-24px))]">
        <DialogHeader>
          <DialogTitle>Remove purchase?</DialogTitle>
          <DialogDescription>
            This will remove {target?.vendorName ?? 'this purchase'} for {toPrice(target?.totalCents ?? 0)}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" size="form" disabled={isRemoving} onClick={() => onTargetChange(null)}>
            Cancel
          </Button>
          <LoadingButton type="button" size="form" loading={isRemoving} loadingLabel="Removing..." onClick={onConfirm}>
            Remove
          </LoadingButton>
        </div>
      </DialogContent>
    </Dialog>
  )
}


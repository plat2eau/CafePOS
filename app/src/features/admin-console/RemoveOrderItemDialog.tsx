import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { LoadingButton } from '@/components/ui/loading-button'
import type { RemoveOrderItemTarget } from './types'

type RemoveOrderItemDialogProps = {
  target: RemoveOrderItemTarget | null
  isRemoving: boolean
  onTargetChange: (target: RemoveOrderItemTarget | null) => void
  onConfirm: () => void
}

export function RemoveOrderItemDialog({
  target,
  isRemoving,
  onTargetChange,
  onConfirm
}: RemoveOrderItemDialogProps) {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isRemoving) {
          onTargetChange(null)
        }
      }}
    >
      <DialogContent
        aria-labelledby="admin-remove-order-item-title"
        onEscapeKeyDown={(event) => {
          if (isRemoving) {
            event.preventDefault()
          }
        }}
        onInteractOutside={(event) => {
          if (isRemoving) {
            event.preventDefault()
          }
        }}
      >
        {target ? (
          <>
            <DialogHeader>
              <p className="eyebrow">Edit order</p>
              <DialogTitle id="admin-remove-order-item-title">Remove this item?</DialogTitle>
              <DialogDescription>
                {target.cancelsOrder
                  ? `Removing ${target.itemName} will leave the order empty and mark it as cancelled.`
                  : `Remove ${target.itemName} from the order.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <LoadingButton
                size="form"
                type="button"
                loading={isRemoving}
                loadingLabel="Removing item..."
                disabled={isRemoving}
                onClick={onConfirm}
              >
                {target.cancelsOrder ? 'Remove item and cancel order' : 'Remove item'}
              </LoadingButton>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}


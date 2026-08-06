import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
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
    <AlertDialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isRemoving) {
          onTargetChange(null)
        }
      }}
    >
      <AlertDialogContent
        aria-labelledby="admin-remove-order-item-title"
        onEscapeKeyDown={(event) => {
          if (isRemoving) {
            event.preventDefault()
          }
        }}
      >
        {target ? (
          <>
            <AlertDialogHeader>
              <p className="eyebrow">Edit order</p>
              <AlertDialogTitle id="admin-remove-order-item-title">Remove this item?</AlertDialogTitle>
              <AlertDialogDescription>
                {target.cancelsOrder
                  ? `Removing ${target.itemName} will leave the order empty and mark it as cancelled.`
                  : `Remove ${target.itemName} from the order.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <LoadingButton
                type="button"
                loading={isRemoving}
                loadingLabel="Removing item..."
                disabled={isRemoving}
                onClick={onConfirm}
              >
                {target.cancelsOrder ? 'Remove item and cancel order' : 'Remove item'}
              </LoadingButton>
            </AlertDialogFooter>
          </>
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  )
}

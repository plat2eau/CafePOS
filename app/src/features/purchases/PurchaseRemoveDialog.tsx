import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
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
    <AlertDialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isRemoving) onTargetChange(null)
      }}
    >
      <AlertDialogContent
        className="w-[min(460px,calc(100vw-24px))]"
        onEscapeKeyDown={(event) => {
          if (isRemoving) {
            event.preventDefault()
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Remove purchase?</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove {target?.vendorName ?? 'this purchase'} for {toPrice(target?.totalCents ?? 0)}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button type="button" variant="secondary" disabled={isRemoving} onClick={() => onTargetChange(null)}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            variant="outline"
            className="border-destructive/35 text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive/25"
            loading={isRemoving}
            loadingLabel="Removing..."
            onClick={onConfirm}
          >
            Remove
          </LoadingButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

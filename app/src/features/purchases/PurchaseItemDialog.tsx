import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'

type PurchaseItemDialogProps = {
  open: boolean
  name: string
  isAdding: boolean
  onClose: () => void
  onNameChange: (value: string) => void
  onSubmit: () => void
}

export function PurchaseItemDialog({
  open,
  name,
  isAdding,
  onClose,
  onNameChange,
  onSubmit
}: PurchaseItemDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent className="w-[min(480px,calc(100vw-24px))]">
        <DialogHeader>
          <DialogTitle>Add item</DialogTitle>
          <DialogDescription>Add an item to the purchase catalog.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <Input
            type="text"
            placeholder="Item name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="secondary" size="form" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              size="form"
              loading={isAdding}
              loadingLabel="Adding item..."
              onClick={onSubmit}
            >
              Add item
            </LoadingButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

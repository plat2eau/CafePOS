import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import {
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementFormField
} from '@/features/management-ui'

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
    <ManagementDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      title="Add purchasable item"
      description="Add an item to the purchase catalog."
    >
      <div className="flex min-h-full flex-col gap-4">
        <ManagementFormField
          htmlFor="purchase-item-name"
          label="Item name"
          description="Reusable purchase catalog item."
        >
          <Input
            id="purchase-item-name"
            type="text"
            placeholder="Item name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </ManagementFormField>
        <ManagementDrawerFooter>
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
            Add purchasable item
          </LoadingButton>
        </ManagementDrawerFooter>
      </div>
    </ManagementDrawer>
  )
}

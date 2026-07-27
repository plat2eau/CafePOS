import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormActions } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'

type VendorDialogProps = {
  open: boolean
  name: string
  phone: string
  address: string
  isAdding: boolean
  onClose: () => void
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onAddressChange: (value: string) => void
  onSubmit: () => void
}

export function VendorDialog({
  open,
  name,
  phone,
  address,
  isAdding,
  onClose,
  onNameChange,
  onPhoneChange,
  onAddressChange,
  onSubmit
}: VendorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent className="w-[min(560px,calc(100vw-24px))]">
        <DialogHeader>
          <DialogTitle>Add vendor</DialogTitle>
          <DialogDescription>Add a vendor to the purchase ledger.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <Input
            type="text"
            placeholder="Vendor name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
          <Input
            type="tel"
            placeholder="Phone"
            value={phone}
            onChange={(event) => onPhoneChange(event.target.value)}
          />
          <Input
            type="text"
            placeholder="Address"
            value={address}
            onChange={(event) => onAddressChange(event.target.value)}
          />
          <FormActions className="sm:flex-row">
            <Button type="button" variant="secondary" size="form" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              size="form"
              loading={isAdding}
              loadingLabel="Adding vendor..."
              onClick={onSubmit}
            >
              Add vendor
            </LoadingButton>
          </FormActions>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import {
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementFormField
} from '@/features/management-ui'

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
    <ManagementDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      title="Add vendor"
      description="Add a vendor to the purchase ledger."
    >
      <div className="flex min-h-full flex-col gap-4">
        <ManagementFormField htmlFor="vendor-name" label="Vendor name" description="Business or supplier name.">
          <Input
            id="vendor-name"
            type="text"
            placeholder="Vendor name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </ManagementFormField>
        <ManagementFormField htmlFor="vendor-phone" label="Phone" description="Optional contact number.">
          <Input
            id="vendor-phone"
            type="tel"
            placeholder="Phone"
            value={phone}
            onChange={(event) => onPhoneChange(event.target.value)}
          />
        </ManagementFormField>
        <ManagementFormField htmlFor="vendor-address" label="Address" description="Optional vendor address.">
          <Input
            id="vendor-address"
            type="text"
            placeholder="Address"
            value={address}
            onChange={(event) => onAddressChange(event.target.value)}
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
            loadingLabel="Adding vendor..."
            onClick={onSubmit}
          >
            Add vendor
          </LoadingButton>
        </ManagementDrawerFooter>
      </div>
    </ManagementDrawer>
  )
}

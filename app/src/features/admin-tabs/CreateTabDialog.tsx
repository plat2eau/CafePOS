import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import {
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementFormField
} from '@/features/management-ui'

type CreateTabDialogProps = {
  open: boolean
  isCreating: boolean
  name: string
  phone: string
  onOpenChange: (open: boolean) => void
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onSubmit: () => void
}

export function CreateTabDialog({
  open,
  isCreating,
  name,
  phone,
  onOpenChange,
  onNameChange,
  onPhoneChange,
  onSubmit
}: CreateTabDialogProps) {
  return (
    <ManagementDrawer
      open={open}
      onOpenChange={(nextOpen) => !isCreating && onOpenChange(nextOpen)}
      title="Create tab account"
      description="Add the customer name and phone number used to find this tab later."
    >
      <div className="flex min-h-full flex-col gap-4">
        <ManagementFormField htmlFor="tab-name" label="Name" description="Customer name shown in the tabs list.">
          <Input
            id="tab-name"
            type="text"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </ManagementFormField>
        <ManagementFormField htmlFor="tab-phone" label="Phone number" description="Number used to find this tab later.">
          <Input
            id="tab-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(event) => onPhoneChange(event.target.value)}
          />
        </ManagementFormField>
        <ManagementDrawerFooter>
          <LoadingButton
            size="form"
            type="button"
            loading={isCreating}
            loadingLabel="Creating..."
            onClick={onSubmit}
          >
            Create tab
          </LoadingButton>
        </ManagementDrawerFooter>
      </div>
    </ManagementDrawer>
  )
}

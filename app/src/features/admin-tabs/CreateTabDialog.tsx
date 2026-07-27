import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'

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
    <Dialog open={open} onOpenChange={(nextOpen) => !isCreating && onOpenChange(nextOpen)}>
      <DialogContent>
        <DialogHeader>
          <p className="eyebrow">New tab</p>
          <DialogTitle>Create tab account</DialogTitle>
          <DialogDescription>
            Add the customer name and phone number used to find this tab later.
          </DialogDescription>
        </DialogHeader>
        <div className="sectionStack compact">
          <FormField>
            <FormLabel htmlFor="tab-name">Name</FormLabel>
            <Input
              id="tab-name"
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
            />
          </FormField>
          <FormField>
            <FormLabel htmlFor="tab-phone">Phone number</FormLabel>
            <Input
              id="tab-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
            />
          </FormField>
        </div>
        <DialogFooter>
          <LoadingButton
            size="form"
            type="button"
            loading={isCreating}
            loadingLabel="Creating..."
            onClick={onSubmit}
          >
            Create tab
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

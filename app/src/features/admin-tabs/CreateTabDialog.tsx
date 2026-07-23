import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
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
          <div className="formField">
            <label htmlFor="tab-name">Name</label>
            <Input
              id="tab-name"
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
            />
          </div>
          <div className="formField">
            <label htmlFor="tab-phone">Phone number</label>
            <Input
              id="tab-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
            />
          </div>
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

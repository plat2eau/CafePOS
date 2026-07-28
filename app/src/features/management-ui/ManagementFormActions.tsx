import Link from 'next/link'
import { Button } from '@/components/ui/button'

type ManagementFormActionsProps = {
  cancelHref?: string
  cancelLabel?: string
  isPending?: boolean
  submitLabel?: string
}

export function ManagementFormActions({
  cancelHref,
  cancelLabel = 'Cancel',
  isPending = false,
  submitLabel = 'Save changes'
}: ManagementFormActionsProps) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
      {cancelHref ? (
        <Button asChild variant="outline">
          <Link href={cancelHref}>{cancelLabel}</Link>
        </Button>
      ) : null}
      <Button type="submit" data-loading={isPending ? 'true' : undefined} disabled={isPending}>
        {isPending ? 'Saving...' : submitLabel}
      </Button>
    </div>
  )
}

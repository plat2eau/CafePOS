import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ManagementRowEditButtonProps = {
  label: string
  onClick: () => void
}

export function ManagementRowEditButton({ label, onClick }: ManagementRowEditButtonProps) {
  return (
    <Button
      type="button"
      variant="soft"
      size="icon"
      className="size-9"
      aria-label={label}
      onClick={onClick}
    >
      <Pencil className="size-4" aria-hidden="true" />
    </Button>
  )
}

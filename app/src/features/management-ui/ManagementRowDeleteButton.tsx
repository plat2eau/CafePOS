import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type ManagementRowDeleteButtonProps = {
  label: string
  onClick: () => void
}

export function ManagementRowDeleteButton({ label, onClick }: ManagementRowDeleteButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-9 border border-destructive/25 bg-destructive/10 text-destructive shadow-none transition-colors hover:border-destructive/40 hover:bg-destructive/15 hover:text-destructive focus-visible:ring-destructive/25"
      aria-label={label}
      onClick={onClick}
    >
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
  )
}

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
      variant="ghost"
      size="icon"
      className="size-9 border border-[rgb(var(--accent-rgb)/0.22)] bg-[rgb(var(--accent-rgb)/0.08)] text-primary shadow-none transition-colors hover:border-[rgb(var(--accent-rgb)/0.35)] hover:bg-[rgb(var(--accent-rgb)/0.14)] hover:text-primary focus-visible:ring-[rgb(var(--accent-rgb)/0.24)]"
      aria-label={label}
      onClick={onClick}
    >
      <Pencil className="size-4" aria-hidden="true" />
    </Button>
  )
}

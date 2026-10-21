import type { ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export type ManagementRowAction = {
  key: string
  label: string
  icon?: ReactNode
  disabled?: boolean
  destructive?: boolean
  onSelect: () => void
}

export function ManagementRowActions({ label, actions }: { label: string; actions: ManagementRowAction[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="soft" size="icon" className="size-9" aria-label={label} disabled={!actions.length}>
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 rounded-xl border border-[var(--border)] bg-[var(--panel-strong)] p-1 text-[var(--text)]">
        {actions.map(action => <DropdownMenuItem key={action.key} disabled={action.disabled}
          variant={action.destructive ? 'destructive' : 'default'}
          className={`rounded-lg data-[highlighted]:bg-[rgb(var(--accent-rgb)/0.12)] ${action.destructive ? 'data-[highlighted]:text-destructive' : 'data-[highlighted]:text-primary'}`}
          onSelect={action.onSelect}>{action.icon}{action.label}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

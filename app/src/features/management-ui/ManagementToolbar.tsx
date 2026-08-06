import type { ReactNode } from 'react'
import { Input } from '@/components/ui/input'

type ManagementToolbarProps = {
  children?: ReactNode
  searchLabel?: string
  searchName?: string
  searchPlaceholder?: string
  defaultSearchValue?: string
  filters?: ReactNode
  actions?: ReactNode
}

export function ManagementToolbar({
  actions,
  children,
  defaultSearchValue,
  filters,
  searchLabel = 'Search',
  searchName = 'search',
  searchPlaceholder = 'Search records'
}: ManagementToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-end sm:justify-between">
      {children ? (
        <div className="min-w-0 flex-1">{children}</div>
      ) : (
        <label className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">
            {searchLabel}
          </span>
          <Input
            name={searchName}
            type="search"
            defaultValue={defaultSearchValue}
            placeholder={searchPlaceholder}
          />
        </label>
      )}
      {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

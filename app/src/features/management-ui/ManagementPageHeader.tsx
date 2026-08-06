import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'

type ManagementPageHeaderProps = {
  eyebrow: string
  title: string
  description: string
  statusLabel?: string
  actions?: ReactNode
}

export function ManagementPageHeader({
  actions,
  description,
  eyebrow,
  statusLabel,
  title
}: ManagementPageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        <p className="lead mt-2">{description}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {statusLabel ? <Badge variant="meta">{statusLabel}</Badge> : null}
        {actions}
      </div>
    </div>
  )
}

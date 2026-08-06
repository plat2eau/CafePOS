import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ManagementActionBarProps = {
  actions?: ReactNode
  children?: ReactNode
  className?: string
  subtitle?: ReactNode
  title?: ReactNode
}

export function ManagementActionBar({
  actions,
  children,
  className,
  subtitle,
  title
}: ManagementActionBarProps) {
  const hasHeading = title || subtitle
  const hasHeader = hasHeading || actions

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {hasHeader ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {hasHeading ? (
            <div className="min-w-0">
              {subtitle ? <p className="eyebrow">{subtitle}</p> : null}
              {title ? <h2>{title}</h2> : null}
            </div>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {actions}
          </div>
        </div>
      ) : null}
      {children}
    </div>
  )
}

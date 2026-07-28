import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ManagementDrawerFooterProps = {
  children: ReactNode
  className?: string
}

export function ManagementDrawerFooter({ children, className }: ManagementDrawerFooterProps) {
  return (
    <div
      className={cn(
        'sticky bottom-0 -mx-5 mt-auto flex flex-col gap-2 border-t border-border bg-card px-5 py-4 sm:flex-row sm:justify-end',
        className
      )}
    >
      {children}
    </div>
  )
}

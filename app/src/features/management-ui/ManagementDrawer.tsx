import type { ReactNode } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type ManagementDrawerProps = {
  children: ReactNode
  description?: ReactNode
  onOpenChange: (open: boolean) => void
  open: boolean
  title: ReactNode
  size?: 'default' | 'wide'
}

export function ManagementDrawer({
  children,
  description,
  onOpenChange,
  open,
  size = 'default',
  title
}: ManagementDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          'flex w-[min(440px,calc(100vw-24px))] max-w-none flex-col overflow-hidden p-0 sm:max-w-none',
          size === 'wide' && 'w-[min(920px,calc(100vw-24px))]'
        )}
      >
        <SheetHeader className="border-b border-border px-5 py-5 pr-14">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-y-auto px-5 py-5">{children}</div>
      </SheetContent>
    </Sheet>
  )
}

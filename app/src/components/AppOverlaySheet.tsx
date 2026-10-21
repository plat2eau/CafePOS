import * as React from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type AppOverlaySheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  eyebrow?: string
  children: React.ReactNode
  footer?: React.ReactNode
  bodyClassName?: string
  contentClassName?: string
}

export default function AppOverlaySheet({
  open,
  onOpenChange,
  title,
  description,
  eyebrow,
  children,
  footer,
  bodyClassName,
  contentClassName
}: AppOverlaySheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          'inset-x-auto bottom-[max(12px,calc(env(safe-area-inset-bottom)+12px))] left-1/2 max-h-[calc(100dvh-env(safe-area-inset-bottom)-32px)] w-[min(720px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-[24px] border border-border bg-[linear-gradient(180deg,rgb(var(--accent-rgb)/0.08),transparent_36%),var(--panel-strong)] p-0 sm:w-[min(720px,calc(100vw-40px))]',
          contentClassName
        )}
      >
        <div className="flex min-h-0 max-h-[calc(100dvh-env(safe-area-inset-bottom)-32px)] flex-col">
          <SheetHeader className="shrink-0 border-b border-border/80 px-4 py-4 sm:px-5">
            <div className="space-y-2 pr-10">
              {eyebrow ? <p className="eyebrow mb-0">{eyebrow}</p> : null}
              <SheetTitle>{title}</SheetTitle>
              {description ? (
                <SheetDescription className="max-w-[48ch] text-[var(--muted)]">
                  {description}
                </SheetDescription>
              ) : null}
            </div>
          </SheetHeader>

          <div className={cn('flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-5', bodyClassName)}>
            {children}
          </div>
          {footer ? (
            <div className="shrink-0 border-t border-border/80 bg-[var(--panel-strong)] px-4 py-4 sm:px-5">
              {footer}
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}

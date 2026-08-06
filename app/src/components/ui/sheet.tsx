'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close
const SheetPortal = DialogPrimitive.Portal

const sheetVariants = cva(
  'fixed z-[71] gap-4 bg-card p-6 text-card-foreground shadow-2xl outline-none',
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 border-b border-border data-[state=closed]:animate-[sheetSlideOutToTop_160ms_ease-in] data-[state=open]:animate-[sheetSlideInFromTop_220ms_cubic-bezier(0.16,1,0.3,1)]',
        bottom:
          'inset-x-0 bottom-0 rounded-t-[22px] border-t border-border data-[state=closed]:animate-[sheetSlideOutToBottom_160ms_ease-in] data-[state=open]:animate-[sheetSlideInFromBottom_220ms_cubic-bezier(0.16,1,0.3,1)]',
        left: 'inset-y-0 left-0 h-full w-3/4 border-r border-border data-[state=closed]:animate-[sheetSlideOutToLeft_160ms_ease-in] data-[state=open]:animate-[sheetSlideInFromLeft_220ms_cubic-bezier(0.16,1,0.3,1)] sm:max-w-sm',
        right:
          'inset-y-0 right-0 h-full w-3/4 border-l border-border data-[state=closed]:animate-[sheetSlideOutToRight_160ms_ease-in] data-[state=open]:animate-[sheetSlideInFromRight_220ms_cubic-bezier(0.16,1,0.3,1)] sm:max-w-sm'
      }
    },
    defaultVariants: {
      side: 'right'
    }
  }
)

function SheetOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm data-[state=closed]:animate-[sheetOverlayHide_160ms_ease-in] data-[state=open]:animate-[sheetOverlayShow_180ms_ease-out]',
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  side = 'right',
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> &
  VariantProps<typeof sheetVariants> & {
    showCloseButton?: boolean
  }) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        className={cn(sheetVariants({ side }), className)}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <DialogPrimitive.Close
            className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-full border border-border bg-background/85 text-muted-foreground shadow-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
            aria-label="Close sheet"
          >
            <span aria-hidden="true" className="relative size-4">
              <span className="absolute top-1/2 left-0 h-px w-4 -translate-y-1/2 rotate-45 bg-current" />
              <span className="absolute top-1/2 left-0 h-px w-4 -translate-y-1/2 -rotate-45 bg-current" />
            </span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-2', className)} {...props} />
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col-reverse gap-3 sm:flex-row sm:justify-end', className)} {...props} />
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title className={cn('text-xl font-semibold tracking-tight', className)} {...props} />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn('text-sm leading-6 text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger
}

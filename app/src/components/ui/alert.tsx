import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const alertVariants = cva('relative w-full rounded-[14px] border px-4 py-3 text-sm', {
  variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        success: 'border-transparent bg-[var(--success-glow)] text-[#9affac]',
        destructive: 'border-transparent bg-destructive/15 text-destructive',
        warning: 'border-yellow-500/35 bg-yellow-500/12 text-yellow-200'
      }
  },
  defaultVariants: {
    variant: 'default'
  }
})

type AlertProps = React.ComponentProps<'div'> & VariantProps<typeof alertVariants>

function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      role="alert"
      data-slot="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="alert-title" className={cn('font-semibold tracking-tight', className)} {...props} />
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('text-sm leading-6 [&_p]:m-0', className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
export type { AlertProps }

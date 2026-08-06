import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

const alertVariants = cva('relative w-full rounded-[14px] border px-4 py-3 text-sm', {
  variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        info: 'border-sky-700/30 bg-sky-50 text-sky-950 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100',
        success:
          'border-emerald-700/30 bg-emerald-50 text-emerald-950 dark:border-emerald-300/35 dark:bg-emerald-400/15 dark:text-emerald-100',
        destructive:
          'border-red-700/30 bg-red-50 text-red-950 dark:border-red-400/35 dark:bg-red-400/15 dark:text-red-100',
        warning:
          'border-amber-700/35 bg-amber-50 text-amber-950 dark:border-yellow-500/35 dark:bg-yellow-500/12 dark:text-yellow-100'
      }
  },
  defaultVariants: {
    variant: 'default'
  }
})

type AlertProps = React.ComponentProps<'div'> & VariantProps<typeof alertVariants>

function Alert({ children, className, variant, ...props }: AlertProps) {
  const shouldShowWarningIcon = variant === 'warning'
  const shouldShowInfoIcon = variant === 'info'

  return (
    <div
      role="alert"
      data-slot="alert"
      className={cn(
        alertVariants({ variant }),
        (shouldShowWarningIcon || shouldShowInfoIcon) && 'flex items-start gap-3',
        className
      )}
      {...props}
    >
      {shouldShowInfoIcon ? (
        <Info
          className="mt-0.5 size-5 shrink-0 text-sky-700 dark:text-sky-400"
          aria-hidden="true"
        />
      ) : null}
      {shouldShowWarningIcon ? (
        <TriangleAlert
          className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-yellow-500"
          aria-hidden="true"
        />
      ) : null}
      <div className="min-w-0">{children}</div>
    </div>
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

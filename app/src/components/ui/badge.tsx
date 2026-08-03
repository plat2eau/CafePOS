import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex min-h-7 items-center rounded-full border border-transparent px-2.5 py-1 text-sm font-semibold',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-[var(--accent-soft)] text-[var(--accent)]',
        success:
          'border-emerald-700/25 bg-emerald-50 text-emerald-950 dark:border-emerald-300/25 dark:bg-emerald-400/15 dark:text-emerald-100',
        destructive: 'bg-destructive text-destructive-foreground',
        meta: 'min-h-[38px] gap-2 border-border bg-[var(--panel-strong)] px-3 py-2 text-muted-foreground',
        muted: 'bg-muted text-muted-foreground',
        outline: 'border-border bg-transparent text-foreground'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

type BadgeProps = React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
export type { BadgeProps }

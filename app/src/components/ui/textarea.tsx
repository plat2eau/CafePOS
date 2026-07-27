import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const textareaVariants = cva(
  'flex w-full rounded-[14px] border border-input bg-[var(--card-bg-strong)] text-base text-foreground shadow-none outline-none transition-[color,box-shadow,border-color] placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring md:text-sm',
  {
    variants: {
      controlSize: {
        default: 'min-h-24 px-[14px] py-3',
        compact: 'min-h-20 px-3 py-2'
      }
    },
    defaultVariants: {
      controlSize: 'default'
    }
  }
)

type TextareaProps = React.ComponentProps<'textarea'> & VariantProps<typeof textareaVariants>

function Textarea({ className, controlSize, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(textareaVariants({ controlSize }), className)}
      {...props}
    />
  )
}

export { Textarea, textareaVariants }
export type { TextareaProps }

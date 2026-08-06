import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const inputVariants = cva(
  'flex w-full min-w-0 rounded-md border border-input bg-background text-base text-foreground shadow-sm outline-none transition-[color,box-shadow] placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring md:text-sm',
  {
    variants: {
      controlSize: {
        default: 'h-10 px-3 py-2',
        form: 'min-h-12 rounded-[14px] px-[14px] py-3'
      }
    },
    defaultVariants: {
      controlSize: 'default'
    }
  }
)

type InputProps = React.ComponentProps<'input'> & VariantProps<typeof inputVariants>

function Input({ className, controlSize, type, ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(inputVariants({ controlSize }), className)}
      {...props}
    />
  )
}

export { Input, inputVariants }
export type { InputProps }

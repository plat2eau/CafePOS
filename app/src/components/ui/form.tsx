import * as React from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

function FormField({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="form-field" className={cn('flex flex-col gap-2', className)} {...props} />
}

function FormLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return <Label data-slot="form-label" className={cn('text-[0.95rem] font-semibold', className)} {...props} />
}

function FormControl({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="form-control" className={cn('grid gap-2', className)} {...props} />
}

function FormMessage({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="form-message"
      className={cn('m-0 text-sm leading-6 text-muted-foreground', className)}
      {...props}
    />
  )
}

function FormActions({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="form-actions" className={cn('flex flex-col gap-2.5', className)} {...props} />
}

function FormFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="form-footer" className={cn('flex flex-col gap-2.5', className)} {...props} />
}

export { FormActions, FormControl, FormField, FormFooter, FormLabel, FormMessage }

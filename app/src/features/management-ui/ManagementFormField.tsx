import type { ReactNode } from 'react'
import { FormField, FormLabel, FormMessage } from '@/components/ui/form'
import { cn } from '@/lib/utils'

type ManagementFormFieldProps = {
  children: ReactNode
  className?: string
  description: ReactNode
  error?: ReactNode
  htmlFor?: string
  label: ReactNode
}

export function ManagementFormField({
  children,
  className,
  description,
  error,
  htmlFor,
  label
}: ManagementFormFieldProps) {
  return (
    <FormField className={cn('gap-2', className)}>
      <div className="space-y-1">
        <FormLabel htmlFor={htmlFor}>{label}</FormLabel>
        <FormMessage>{description}</FormMessage>
      </div>
      {children}
      {error ? <p className="m-0 text-sm leading-6 text-destructive">{error}</p> : null}
    </FormField>
  )
}

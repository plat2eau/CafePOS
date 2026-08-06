import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type SettingsDetailValue = number | string | null | undefined

export type SettingsDetailItem = {
  content?: ReactNode
  label: string
  span?: 'full'
  value: SettingsDetailValue
}

type SettingsDetailGridProps = {
  className?: string
  items: SettingsDetailItem[]
}

function isMissingValue(value: SettingsDetailValue) {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
}

function SettingsDetailValue({ value }: { value: SettingsDetailValue }) {
  const isMissing = isMissingValue(value)

  return (
    <span className={isMissing ? 'text-muted-foreground' : undefined}>
      {isMissing ? 'Not set' : value}
    </span>
  )
}

export function SettingsDetailGrid({ className, items }: SettingsDetailGridProps) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', className)}>
      {items.map((item) => (
        <div
          key={item.label}
          className={cn('flex min-w-0 flex-col gap-2', item.span === 'full' && 'sm:col-span-2')}
        >
          <span className="text-sm font-medium text-muted-foreground">{item.label}</span>
          <div className="min-h-10">
            {item.content ?? <SettingsDetailValue value={item.value} />}
          </div>
        </div>
      ))}
    </div>
  )
}

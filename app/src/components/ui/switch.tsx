'use client'

import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { cn } from '@/lib/utils'

type SwitchProps = React.ComponentProps<typeof SwitchPrimitive.Root> & {
  thumbChildren?: React.ReactNode
}

function Switch({ className, thumbChildren, ...props }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full border border-border bg-[var(--card-bg)] p-0.5 outline-none transition-colors data-[state=checked]:border-[rgb(var(--accent-rgb)/0.5)] data-[state=checked]:bg-[var(--accent-soft)] disabled:opacity-55 focus-visible:ring-[3px] focus-visible:ring-ring',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none flex size-5 items-center justify-center rounded-full bg-[var(--muted)] shadow-[0_2px_6px_rgb(var(--shadow-rgb)/0.18)] ring-0 transition-[transform,background-color] data-[state=checked]:translate-x-5 data-[state=checked]:bg-[var(--accent)] data-[state=unchecked]:translate-x-0"
      >
        {thumbChildren}
      </SwitchPrimitive.Thumb>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
export type { SwitchProps }

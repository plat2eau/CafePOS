'use client'

import type { AdminMenuItem } from '@cafepos/backend-contract'

function getDietLabel(dietType: NonNullable<AdminMenuItem['dietType']>) {
  if (dietType === 'veg') return 'Veg'
  if (dietType === 'egg') return 'Egg'

  return 'Non veg'
}

function getDietColorClassName(dietType: NonNullable<AdminMenuItem['dietType']>) {
  if (dietType === 'veg') return 'text-[#2f8f4e]'
  if (dietType === 'egg') return 'text-[#b7791f]'

  return 'text-[#9f3e2d]'
}

export function MenuItemImageCell({ item }: { item: AdminMenuItem }) {
  return (
    <div className="size-14 overflow-hidden rounded-md border border-border bg-[var(--card-bg)]">
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt={item.name} className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-xs font-semibold text-muted-foreground">
          No image
        </div>
      )}
    </div>
  )
}

export function MenuItemDietCell({ item }: { item: AdminMenuItem }) {
  if (!item.dietType) return null

  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span
        className={`relative size-3.5 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[2.5px] after:rounded-full after:bg-current ${getDietColorClassName(item.dietType)}`}
        aria-hidden="true"
      />
      {getDietLabel(item.dietType)}
    </span>
  )
}

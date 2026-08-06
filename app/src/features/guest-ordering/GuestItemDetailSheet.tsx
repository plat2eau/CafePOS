import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '@/components/ui/sheet'
import { getDietKind, getDisplayDescription, toPrice } from './helpers'
import type { MenuItemDetail } from './types'

const dietIndicatorClassName =
  'relative size-4 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[3px] after:rounded-full after:bg-current'

function getDietLabel(dietKind: 'veg' | 'egg' | 'non-veg') {
  if (dietKind === 'veg') return 'Veg'
  if (dietKind === 'egg') return 'Egg'

  return 'Non veg'
}

function getDietClassName(dietKind: 'veg' | 'egg' | 'non-veg') {
  if (dietKind === 'veg') return 'text-[#2f8f4e]'
  if (dietKind === 'egg') return 'text-[#b7791f]'

  return 'text-[#9f3e2d]'
}

type GuestItemDetailSheetProps = {
  detail: MenuItemDetail | null
  open: boolean
  previewMode: boolean
  onAddQuantity: (delta: number) => void
  onOpenChange: (open: boolean) => void
}

export function GuestItemDetailSheet({
  detail,
  open,
  previewMode,
  onAddQuantity,
  onOpenChange
}: GuestItemDetailSheetProps) {
  const [draftQuantity, setDraftQuantity] = useState(1)

  useEffect(() => {
    if (open) {
      setDraftQuantity(1)
    }
  }, [detail?.item.id, detail?.portion, open])

  if (!detail) {
    return null
  }

  const { item, priceCents, title } = detail
  const dietKind = getDietKind({
    description: item.description,
    dietType: item.diet_type
  })
  const displayDescription = getDisplayDescription(item.description)
  const lineTotalCents = draftQuantity * priceCents

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="inset-x-auto bottom-0 left-1/2 max-h-[calc(100vh-24px)] w-full max-w-[720px] -translate-x-1/2 overflow-visible border-0 bg-transparent p-0 shadow-none"
      >
        <SheetTitle className="sr-only">{title}</SheetTitle>
        <SheetDescription className="sr-only">
          Item details and add controls for {title}.
        </SheetDescription>
        <SheetClose
          className="absolute left-1/2 top-[-76px] inline-flex size-14 -translate-x-1/2 items-center justify-center rounded-full border border-[rgb(255_255_255/0.08)] bg-[var(--card-bg-strong)] text-[var(--text)] shadow-[0_14px_30px_rgb(var(--shadow-rgb)/0.28)] outline-none transition hover:bg-[var(--panel-strong)] focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
          aria-label="Close item details"
        >
          <X className="size-7" aria-hidden="true" />
        </SheetClose>

        <div className="max-h-[calc(100vh-24px)] overflow-hidden rounded-t-[26px] bg-[var(--panel-strong)] text-[var(--text)] shadow-[0_-18px_44px_rgb(var(--shadow-rgb)/0.26)]">
          <div className="max-h-[calc(100vh-122px)] overflow-y-auto px-4 pb-5 pt-4">
            <div className="rounded-3xl bg-[var(--card-bg-strong)] p-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.16)]">
              {item.image_url ? (
                <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--panel)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="size-full object-cover"
                  />
                </div>
              ) : null}

              <div className="px-1 pt-4">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  {dietKind ? (
                    <span
                      className={`${dietIndicatorClassName} mt-1 ${getDietClassName(dietKind)}`}
                      aria-label={getDietLabel(dietKind)}
                      title={getDietLabel(dietKind)}
                    />
                  ) : null}
                  <h3 className="m-0 min-w-0 max-w-full break-words text-[1.5rem] font-bold leading-tight">
                    {title}
                  </h3>
                </div>
              </div>

              {displayDescription ? (
                <p className="m-0 px-1 pt-4 text-[0.9rem] font-medium leading-[1.45] text-[var(--muted)]">
                  {displayDescription}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-[minmax(8rem,0.78fr)_minmax(0,1.5fr)] gap-3 border-t border-[rgb(var(--accent-rgb)/0.12)] bg-[var(--panel)] px-4 py-4 max-[380px]:grid-cols-[7.5rem_minmax(0,1fr)]">
            <div className="grid min-h-14 grid-cols-3 overflow-hidden rounded-xl bg-[var(--card-bg-strong)] shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_1px_rgb(var(--accent-rgb)/0.12)]">
              <button
                type="button"
                className="bg-transparent text-xl font-extrabold text-[var(--accent)] transition hover:bg-[rgb(var(--accent-rgb)/0.1)] disabled:opacity-35 border-0"
                disabled={draftQuantity <= 1 || previewMode}
                aria-label="Reduce quantity"
                onClick={() => setDraftQuantity((current) => Math.max(1, current - 1))}
              >
                -
              </button>
              <span className="inline-flex items-center justify-center text-lg font-extrabold text-[var(--text)]">
                {draftQuantity}
              </span>
              <button
                type="button"
                className="bg-transparent text-xl font-extrabold text-[var(--accent)] transition hover:bg-[rgb(var(--accent-rgb)/0.1)] disabled:opacity-35 border-0"
                disabled={previewMode}
                aria-label="Increase quantity"
                onClick={() => setDraftQuantity((current) => current + 1)}
              >
                +
              </button>
            </div>
            <Button
              type="button"
              size="form"
              className="min-w-0 rounded-xl text-base font-extrabold"
              disabled={previewMode}
              onClick={() => {
                onAddQuantity(draftQuantity)
                onOpenChange(false)
              }}
            >
              Add item {toPrice(lineTotalCents)}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

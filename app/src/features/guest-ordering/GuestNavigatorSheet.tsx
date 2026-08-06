import { SquareMenu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { CategorySection } from './types'

type GuestNavigatorSheetProps = {
  open: boolean
  activeCategoryId: string
  categorySections: CategorySection[]
  onOpenChange: (open: boolean) => void
  onJumpToCategory: (categoryId: string, anchorId: string) => void
}

export function GuestNavigatorSheet({
  open,
  activeCategoryId,
  categorySections,
  onOpenChange,
  onJumpToCategory
}: GuestNavigatorSheetProps) {
  if (categorySections.length <= 1) {
    return null
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon"
          className="guestCategoryNavigatorTrigger rounded-full shadow-[0_14px_30px_rgb(var(--shadow-rgb)/0.18)]"
          aria-label="Browse menu sections"
        >
          <SquareMenu aria-hidden="true" className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="top"
        sideOffset={12}
        className="w-[min(300px,calc(100vw-24px))] rounded-2xl bg-[var(--panel-strong)] p-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-[0.72rem] font-extrabold uppercase tracking-[0.08em] text-[var(--accent)]">
              Jump to
            </p>
            <h2 className="m-0 text-lg leading-6">Menu sections</h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="guestServicePopoverClose size-8 shrink-0 rounded-full"
            aria-label="Close menu sections"
            onClick={() => onOpenChange(false)}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
        <nav className="mt-3 flex max-h-[min(420px,60vh)] flex-col gap-2 overflow-y-auto" aria-label="Menu sections">
          {categorySections.map((category) => {
            const isActive = activeCategoryId === category.id

            return (
              <Button
                key={category.id}
                className="h-auto justify-start rounded-2xl px-4 py-3 text-left"
                variant={isActive ? 'default' : 'secondary'}
                type="button"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onJumpToCategory(category.id, category.anchorId)}
              >
                {category.name}
              </Button>
            )
          })}
        </nav>
      </PopoverContent>
    </Popover>
  )
}

import AppOverlaySheet from '@/components/AppOverlaySheet'
import { Button } from '@/components/ui/button'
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
    <AppOverlaySheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow="Browse menu"
      title="Jump to a section"
      description="Move straight to the category you want without scrolling through the full menu."
    >
      <nav className="flex flex-col gap-2" aria-label="Menu sections">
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
    </AppOverlaySheet>
  )
}

import type { RefObject } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import type { MenuCategorySection } from './types'

type AdminMenuCategoryNavigatorProps = {
  activeCategoryId: string
  categories: MenuCategorySection[]
  navigatorRef: RefObject<HTMLDivElement | null>
  onJumpToCategory: (categoryId: string, anchorId: string) => void
}

export function AdminMenuCategoryNavigator({
  activeCategoryId,
  categories,
  navigatorRef,
  onJumpToCategory
}: AdminMenuCategoryNavigatorProps) {
  const activeIndex = categories.findIndex((category) => category.id === activeCategoryId)
  const isPreviousDisabled = activeIndex <= 0
  const isNextDisabled = activeIndex >= categories.length - 1

  function jumpBy(delta: -1 | 1) {
    const target = categories[activeIndex + delta]

    if (!target) return

    onJumpToCategory(target.id, target.anchorId)
  }

  return (
    <TooltipProvider>
      <nav className="menuFloatingNavigator adminMenuCategoryNavigator" aria-label="Menu sections">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              className="adminMenuCategoryNavButton"
              size="icon"
              variant="secondary"
              type="button"
              aria-label="Previous menu category"
              disabled={isPreviousDisabled}
              onClick={() => jumpBy(-1)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Previous category</TooltipContent>
        </Tooltip>

        <div
          className="menuFloatingNavigatorInner adminMenuCategoryNavigatorScroller"
          ref={navigatorRef}
        >
          {categories.map((category) => {
            const isActive = activeCategoryId === category.id

            return (
              <Button
                key={category.id}
                className="menuFloatingNavigatorPill"
                size="sm"
                variant={isActive ? 'default' : 'secondary'}
                type="button"
                aria-current={isActive ? 'true' : undefined}
                aria-controls={category.anchorId}
                data-category-id={category.id}
                onClick={() => onJumpToCategory(category.id, category.anchorId)}
              >
                {category.name}
              </Button>
            )
          })}
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              className="adminMenuCategoryNavButton"
              size="icon"
              variant="secondary"
              type="button"
              aria-label="Next menu category"
              disabled={isNextDisabled}
              onClick={() => jumpBy(1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Next category</TooltipContent>
        </Tooltip>
      </nav>
    </TooltipProvider>
  )
}

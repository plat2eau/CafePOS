import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'
import SearchBar from '@/components/SearchBar'
import type { CategorySection } from './types'

type GuestMenuSearchProps = {
  searchBarWrapRef: RefObject<HTMLDivElement | null>
  mobileNavigatorInnerRef: RefObject<HTMLDivElement | null>
  searchQuery: string
  activeCategoryId: string
  categorySections: CategorySection[]
  onSearchChange: (value: string) => void
  onJumpToCategory: (categoryId: string, anchorId: string) => void
}

export function GuestMenuSearch({
  searchBarWrapRef,
  mobileNavigatorInnerRef,
  searchQuery,
  activeCategoryId,
  categorySections,
  onSearchChange,
  onJumpToCategory
}: GuestMenuSearchProps) {
  return (
    <div className="menuSearchBarWrap" ref={searchBarWrapRef}>
      <SearchBar
        label="Menu search"
        placeholder="Search coffee, tea, snacks..."
        value={searchQuery}
        onChange={onSearchChange}
      >
        {categorySections.length > 1 ? (
          <nav className="menuFloatingNavigator sm:hidden" aria-label="Menu sections">
            <div className="menuFloatingNavigatorInner" ref={mobileNavigatorInnerRef}>
              {categorySections.map((category) => (
                <Button
                  key={category.id}
                  className={`menuFloatingNavigatorPill ${activeCategoryId === category.id ? 'isActive' : ''}`}
                  size="sm"
                  variant={activeCategoryId === category.id ? 'default' : 'secondary'}
                  type="button"
                  data-category-id={category.id}
                  aria-current={activeCategoryId === category.id ? 'true' : undefined}
                  onClick={() => onJumpToCategory(category.id, category.anchorId)}
                >
                  {category.name}
                </Button>
              ))}
            </div>
          </nav>
        ) : null}
      </SearchBar>
    </div>
  )
}

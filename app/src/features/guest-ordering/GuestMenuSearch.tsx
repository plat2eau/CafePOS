import type { RefObject } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import SearchBar from '@/components/SearchBar'
import type { DietFilter } from './types'

const dietFilterOptions: Array<{ label: string; value: Exclude<DietFilter, 'all'> }> = [
  { label: 'Veg', value: 'veg' },
  { label: 'Non Veg', value: 'non-veg' },
  { label: 'Egg', value: 'egg' }
]

type GuestMenuSearchProps = {
  searchBarWrapRef: RefObject<HTMLDivElement | null>
  searchQuery: string
  dietFilter: DietFilter
  onDietFilterChange: (value: DietFilter) => void
  onSearchChange: (value: string) => void
}

function DietFilterIcon({ dietType }: { dietType: Exclude<DietFilter, 'all'> }) {
  const colorClassName =
    dietType === 'veg'
      ? 'text-[#2f8f4e]'
      : dietType === 'egg'
        ? 'text-[#b7791f]'
        : 'text-[#9f3e2d]'

  return (
    <span
      className={`relative size-3.5 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[2.5px] after:rounded-full after:bg-current ${colorClassName}`}
      aria-hidden="true"
    />
  )
}

export function GuestMenuSearch({
  searchBarWrapRef,
  searchQuery,
  dietFilter,
  onDietFilterChange,
  onSearchChange
}: GuestMenuSearchProps) {
  return (
    <div className="menuSearchBarWrap" ref={searchBarWrapRef}>
      <SearchBar
        label="Menu search"
        placeholder="Search coffee, tea, snacks..."
        value={searchQuery}
        onChange={onSearchChange}
      >
        <div className="menuFloatingNavigator" aria-label="Diet filters">
          <div className="menuFloatingNavigatorInner">
            {dietFilterOptions.map((option) => {
              const isActive = dietFilter === option.value

              return (
                <Button
                  key={option.value}
                  className={`menuFloatingNavigatorPill ${isActive ? 'isActive' : ''}`}
                  size="sm"
                  variant={isActive ? 'default' : 'secondary'}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={isActive ? `Clear ${option.label} filter` : `Show ${option.label} items`}
                  onClick={() => onDietFilterChange(isActive ? 'all' : option.value)}
                >
                  <DietFilterIcon dietType={option.value} />
                  {option.label}
                  {isActive ? <X className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                </Button>
              )
            })}
          </div>
        </div>
      </SearchBar>
    </div>
  )
}

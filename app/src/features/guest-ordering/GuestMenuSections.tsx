import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SectionCard } from '@/components/ui/section-card'
import { SurfaceCard } from '@/components/ui/surface-card'
import {
  buildQuantityKey,
  getDietKind,
  getDisplayDescription,
  isPortionEnabled,
  toPrice
} from './helpers'
import type { CategorySection, MenuItem, Portion } from './types'

const menuCategoryClassName =
  'scroll-mt-6 rounded-none border-0 bg-transparent p-0 shadow-none max-sm:scroll-mt-[calc(var(--menu-sticky-offset,92px)+16px)]'
const menuCategoryTitleClassName = 'mb-2.5 mt-0 text-[clamp(1rem,1.6vw,1.2rem)] leading-[1.15] max-sm:mb-2 max-sm:text-[0.98rem]'
const menuItemTitleRowClassName = 'flex min-w-0 items-center gap-2 max-sm:flex-nowrap'
const dietIndicatorClassName =
  'relative size-3.5 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[2.5px] after:rounded-full after:bg-current'
const menuItemQuantityStepperClassName =
  'max-w-full gap-1.5 rounded-full border border-[rgb(var(--accent-rgb)/0.14)] bg-[rgb(var(--accent-rgb)/0.06)] p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.34)] max-sm:w-auto max-sm:max-w-fit max-sm:self-start [&_.quantityButton]:size-10 [&_.quantityButton]:border-[rgb(var(--accent-rgb)/0.16)] [&_.quantityButton]:bg-[var(--panel-strong)] [&_.quantityButton]:text-[1.15rem] [&_.quantityButton]:font-semibold [&_.quantityValue]:min-w-[2ch] [&_.quantityValue]:text-base [&_.quantityValue]:font-extrabold'

type GuestMenuSectionsProps = {
  categorySections: CategorySection[]
  itemsByCategory: Map<string, MenuItem[]>
  quantities: Record<string, number>
  previewMode: boolean
  onAdjustQuantity: (itemId: string, delta: number) => void
  onAdjustPortionQuantity: (itemId: string, portion: Portion, delta: number) => void
}

export function GuestMenuSections({
  categorySections,
  itemsByCategory,
  quantities,
  previewMode,
  onAdjustQuantity,
  onAdjustPortionQuantity
}: GuestMenuSectionsProps) {
  if (categorySections.length === 0) {
    return (
      <div className="grid">
        <SectionCard tone="support">
          <p className="eyebrow">No matches</p>
          <h2>No menu items found</h2>
          <p>Try a different search term to find something from the menu.</p>
        </SectionCard>
      </div>
    )
  }

  return (
    <div className="grid">
      {categorySections.map((category) => {
        const categoryItems = itemsByCategory.get(category.id) ?? []

        return (
          <section
            className={menuCategoryClassName}
            key={category.id}
            id={category.anchorId}
            data-category-id={category.id}
          >
            <h2 className={menuCategoryTitleClassName}>{category.name}</h2>
            {categoryItems.length === 0 ? (
              <p>No available items in this category yet.</p>
            ) : (
              <div className="contentStack">
                {categoryItems.map((item) => (
                  <MenuItemRows
                    key={item.id}
                    item={item}
                    quantities={quantities}
                    previewMode={previewMode}
                    onAdjustQuantity={onAdjustQuantity}
                    onAdjustPortionQuantity={onAdjustPortionQuantity}
                  />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

type MenuItemRowsProps = {
  item: MenuItem
  quantities: Record<string, number>
  previewMode: boolean
  onAdjustQuantity: (itemId: string, delta: number) => void
  onAdjustPortionQuantity: (itemId: string, portion: Portion, delta: number) => void
}

function MenuItemRows({
  item,
  quantities,
  previewMode,
  onAdjustQuantity,
  onAdjustPortionQuantity
}: MenuItemRowsProps) {
  if (!isPortionEnabled(item)) {
    return (
      <MenuItemCard
        item={item}
        quantity={quantities[buildQuantityKey(item.id)] ?? 0}
        priceCents={item.price_cents}
        previewMode={previewMode}
        decrementLabel={`Remove one ${item.name}`}
        incrementLabel={`Add one ${item.name}`}
        onDecrement={() => onAdjustQuantity(item.id, -1)}
        onIncrement={() => onAdjustQuantity(item.id, 1)}
      />
    )
  }

  return (
    <>
      <MenuItemCard
        item={item}
        title={`${item.name} (Half)`}
        quantity={quantities[buildQuantityKey(item.id, 'half')] ?? 0}
        priceCents={item.half_price_cents ?? 0}
        previewMode={previewMode}
        decrementLabel={`Remove half ${item.name}`}
        incrementLabel={`Add half ${item.name}`}
        onDecrement={() => onAdjustPortionQuantity(item.id, 'half', -1)}
        onIncrement={() => onAdjustPortionQuantity(item.id, 'half', 1)}
      />
      <MenuItemCard
        item={item}
        title={`${item.name} (Full)`}
        quantity={quantities[buildQuantityKey(item.id, 'full')] ?? 0}
        priceCents={item.full_price_cents ?? 0}
        previewMode={previewMode}
        decrementLabel={`Remove full ${item.name}`}
        incrementLabel={`Add full ${item.name}`}
        onDecrement={() => onAdjustPortionQuantity(item.id, 'full', -1)}
        onIncrement={() => onAdjustPortionQuantity(item.id, 'full', 1)}
      />
    </>
  )
}

type MenuItemCardProps = {
  item: MenuItem
  quantity: number
  priceCents: number
  previewMode: boolean
  decrementLabel: string
  incrementLabel: string
  title?: string
  onDecrement: () => void
  onIncrement: () => void
}

function MenuItemCard({
  item,
  quantity,
  priceCents,
  previewMode,
  decrementLabel,
  incrementLabel,
  title = item.name,
  onDecrement,
  onIncrement
}: MenuItemCardProps) {
  const dietKind = getDietKind(item.description)
  const displayDescription = getDisplayDescription(item.description)

  return (
    <SurfaceCard className="flex flex-col items-stretch gap-2.5 p-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className={menuItemTitleRowClassName}>
            {dietKind ? (
              <span
                className={`${dietIndicatorClassName} ${dietKind === 'veg' ? 'text-[#2f8f4e]' : 'text-[#9f3e2d]'}`}
                aria-label={dietKind === 'veg' ? 'Veg' : 'Non veg'}
                title={dietKind === 'veg' ? 'Veg' : 'Non veg'}
              />
            ) : null}
            <h3 className="m-0 min-w-0 text-[clamp(1rem,1.35vw,1.2rem)] font-semibold leading-[1.1] max-sm:flex-auto max-sm:text-base max-sm:leading-[1.15]">{title}</h3>
          </div>
          {displayDescription ? (
            <div className="flex flex-wrap items-start gap-1.5 text-sm text-[var(--muted)]">
              <p className="m-0 leading-[1.45]">{displayDescription}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 max-sm:flex-row">
        <strong className="inline-flex min-h-11 items-center rounded-full bg-[linear-gradient(180deg,rgb(var(--accent-rgb)/0.15),rgb(var(--accent-rgb)/0.09))] px-3.5 text-[0.96rem] font-extrabold text-[var(--accent)] shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] max-sm:self-start">
          {toPrice(priceCents)}
        </strong>
        <QuantityStepper
          className={menuItemQuantityStepperClassName}
          value={quantity}
          disabled={previewMode}
          decrementLabel={decrementLabel}
          incrementLabel={incrementLabel}
          onDecrement={onDecrement}
          onIncrement={onIncrement}
        />
      </div>
    </SurfaceCard>
  )
}

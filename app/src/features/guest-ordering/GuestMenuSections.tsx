import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SectionCard } from '@/components/ui/section-card'
import {
  buildQuantityKey,
  getDietKind,
  getDisplayDescription,
  isPortionEnabled,
  toPrice
} from './helpers'
import type { CategorySection, MenuItem, Portion } from './types'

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
            className="menuCategoryCard"
            key={category.id}
            id={category.anchorId}
            data-category-id={category.id}
          >
            <h2 className="menuCategoryTitle">{category.name}</h2>
            {categoryItems.length === 0 ? (
              <p>No available items in this category yet.</p>
            ) : (
              <div className="stack">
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
    <div className="menuItem">
      <div className="menuItemHeader">
        <div className="menuItemTitleBlock">
          <div className="menuItemTitleRow">
            {dietKind ? (
              <span
                className={`dietIndicator ${dietKind === 'veg' ? 'veg' : 'nonVeg'}`}
                aria-label={dietKind === 'veg' ? 'Veg' : 'Non veg'}
                title={dietKind === 'veg' ? 'Veg' : 'Non veg'}
              />
            ) : null}
            <h3>{title}</h3>
          </div>
          {displayDescription ? (
            <div className="menuItemMeta">
              <p>{displayDescription}</p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="menuItemFooter">
        <strong className="menuItemPrice">{toPrice(priceCents)}</strong>
        <QuantityStepper
          className="menuItemQuantityStepper"
          value={quantity}
          disabled={previewMode}
          decrementLabel={decrementLabel}
          incrementLabel={incrementLabel}
          onDecrement={onDecrement}
          onIncrement={onIncrement}
        />
      </div>
    </div>
  )
}

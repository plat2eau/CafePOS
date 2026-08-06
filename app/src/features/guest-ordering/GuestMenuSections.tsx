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

const menuCategoryClassName =
  'scroll-mt-6 rounded-none border-0 bg-transparent p-0 shadow-none max-sm:scroll-mt-[calc(var(--menu-sticky-offset,92px)+16px)]'
const menuCategoryHeaderClassName =
  'border-l-4 border-[var(--accent)] bg-[rgb(var(--accent-rgb)/0.08)] px-3 py-2.5 shadow-[inset_0_-1px_0_rgb(var(--accent-rgb)/0.12)]'
const menuCategoryTitleClassName =
  'm-0 text-[clamp(1.18rem,2vw,1.45rem)] font-extrabold leading-[1.12] max-sm:text-[1.16rem]'
const menuItemRowClassName =
  'grid grid-cols-[minmax(0,1fr)_clamp(7.5rem,26vw,11rem)] items-start gap-4 border-b border-[rgb(var(--accent-rgb)/0.12)] py-5 last:border-b-0 max-[380px]:grid-cols-[minmax(0,1fr)_6.75rem] max-sm:gap-3 max-sm:py-4'
const menuItemTitleRowClassName = 'flex min-w-0 items-center gap-2 max-sm:flex-nowrap'
const dietIndicatorClassName =
  'relative size-3.5 shrink-0 rounded-[3px] border border-current after:absolute after:inset-[2.5px] after:rounded-full after:bg-current'
const menuItemMediaClassName =
  'relative min-h-[8.5rem] pb-7 max-[380px]:min-h-[7.75rem] max-sm:pb-6'
const menuItemActionOnlyClassName = 'relative min-h-12 pt-1'
const menuItemImageClassName =
  'aspect-square w-full overflow-hidden rounded-2xl border border-[rgb(var(--accent-rgb)/0.12)] bg-[var(--panel)] shadow-[0_10px_24px_rgb(var(--shadow-rgb)/0.12)]'
const menuItemAddButtonClassName =
  'absolute inset-x-0 bottom-0 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[rgb(var(--accent-rgb)/0.32)] bg-[var(--primary)] px-3 text-[0.95rem] font-extrabold uppercase tracking-[0.02em] text-[var(--primary-foreground)] shadow-[0_10px_22px_rgb(var(--shadow-rgb)/0.16)] transition hover:translate-y-[-1px] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 max-[380px]:min-h-11 max-[380px]:text-[0.86rem]'
const menuItemQuantityStepperClassName =
  'absolute inset-x-0 bottom-0 max-w-full justify-center gap-1.5 rounded-xl border border-[rgb(var(--accent-rgb)/0.32)] bg-[var(--primary)] p-1 shadow-[0_10px_22px_rgb(var(--shadow-rgb)/0.16)] max-sm:w-auto [&_.quantityButton]:size-10 [&_.quantityButton]:border-0 [&_.quantityButton]:bg-transparent [&_.quantityButton]:text-[1.15rem] [&_.quantityButton]:font-extrabold [&_.quantityButton]:text-[var(--primary-foreground)] [&_.quantityValue]:min-w-[2ch] [&_.quantityValue]:text-base [&_.quantityValue]:font-extrabold [&_.quantityValue]:text-[var(--primary-foreground)] max-[380px]:[&_.quantityButton]:size-9'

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

type GuestMenuSectionsProps = {
  categorySections: CategorySection[]
  itemsByCategory: Map<string, MenuItem[]>
  quantities: Record<string, number>
  previewMode: boolean
  onAdjustQuantity: (itemId: string, delta: number) => void
  onAdjustPortionQuantity: (itemId: string, portion: Portion, delta: number) => void
  onOpenItemDetail: (itemId: string, portion: Portion | null) => void
}

export function GuestMenuSections({
  categorySections,
  itemsByCategory,
  quantities,
  previewMode,
  onAdjustQuantity,
  onAdjustPortionQuantity,
  onOpenItemDetail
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
    <div className="grid gap-11 max-sm:gap-9">
      {categorySections.map((category) => {
        const categoryItems = itemsByCategory.get(category.id) ?? []

        return (
          <section
            className={menuCategoryClassName}
            key={category.id}
            id={category.anchorId}
            data-category-id={category.id}
          >
            <div className={menuCategoryHeaderClassName}>
              <h2 className={menuCategoryTitleClassName}>{category.name}</h2>
            </div>
            {categoryItems.length === 0 ? (
              <p>No available items in this category yet.</p>
            ) : (
              <div className="mt-2">
                {categoryItems.map((item) => (
                  <MenuItemRows
                    key={item.id}
                    item={item}
                    quantities={quantities}
                    previewMode={previewMode}
                    onAdjustQuantity={onAdjustQuantity}
                    onAdjustPortionQuantity={onAdjustPortionQuantity}
                    onOpenItemDetail={onOpenItemDetail}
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
  onOpenItemDetail: (itemId: string, portion: Portion | null) => void
}

function MenuItemRows({
  item,
  quantities,
  previewMode,
  onAdjustQuantity,
  onAdjustPortionQuantity,
  onOpenItemDetail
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
        onOpenDetails={() => onOpenItemDetail(item.id, null)}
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
        onOpenDetails={() => onOpenItemDetail(item.id, 'half')}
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
        onOpenDetails={() => onOpenItemDetail(item.id, 'full')}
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
  onOpenDetails: () => void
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
  onIncrement,
  onOpenDetails
}: MenuItemCardProps) {
  const dietKind = getDietKind({
    description: item.description,
    dietType: item.diet_type
  })
  const displayDescription = getDisplayDescription(item.description)
  const hasImage = Boolean(item.image_url)

  return (
    <article
      className={`${menuItemRowClassName} cursor-pointer transition hover:bg-[rgb(var(--accent-rgb)/0.04)] focus-within:bg-[rgb(var(--accent-rgb)/0.04)]`}
      role="button"
      tabIndex={0}
      onClick={onOpenDetails}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpenDetails()
        }
      }}
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <div className={menuItemTitleRowClassName}>
            {dietKind ? (
              <span
                className={`${dietIndicatorClassName} ${getDietClassName(dietKind)}`}
                aria-label={getDietLabel(dietKind)}
                title={getDietLabel(dietKind)}
              />
            ) : null}
            <h3 className="m-0 min-w-0 text-[clamp(1.05rem,1.55vw,1.35rem)] font-extrabold leading-[1.16] max-sm:flex-auto max-sm:text-[1.08rem]">
              {title}
            </h3>
          </div>
          <strong className="text-[1rem] font-extrabold leading-none text-[var(--text)]">
            {toPrice(priceCents)}
          </strong>
        </div>
        {displayDescription ? (
          <p className="guestMenuItemDescription m-0 text-[0.95rem] font-medium leading-[1.45] text-[var(--muted)] max-sm:text-[0.9rem]">
            {displayDescription}
          </p>
        ) : null}
      </div>

      <div className={hasImage ? menuItemMediaClassName : menuItemActionOnlyClassName}>
        {item.image_url ? (
          <div className={menuItemImageClassName}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.image_url}
              alt={item.name}
              className="size-full object-cover"
              loading="lazy"
            />
          </div>
        ) : null}
        {quantity > 0 ? (
          <div
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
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
        ) : (
          <button
            className={menuItemAddButtonClassName}
            type="button"
            disabled={previewMode}
            aria-label={incrementLabel}
            onClick={(event) => {
              event.stopPropagation()
              onIncrement()
            }}
          >
            ADD
            <span className="text-xl leading-none" aria-hidden="true">
              +
            </span>
          </button>
        )}
      </div>
    </article>
  )
}

'use client'

import { useActionState, useEffect, useMemo, useState } from 'react'
import AppOverlaySheet from '@/components/AppOverlaySheet'
import FormActionButton from '@/components/FormActionButton'
import SearchBar from '@/components/SearchBar'
import { Button } from '@/components/ui/button'
import { FlashMessage } from '@/components/ui/flash-message'
import { Input } from '@/components/ui/input'
import { QuantityStepper } from '@/components/ui/quantity-stepper'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { Textarea } from '@/components/ui/textarea'
import { searchMenuItems } from '@/lib/menu-search'
import type { OnlineOrderActionState } from '@/app/order/actions'

type Portion = 'half' | 'full'
type OnlineMode = 'reservation' | 'takeaway' | 'delivery'

type MenuCategory = {
  id: string
  name: string
}

type MenuItem = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  sort_order: number
}

type SelectedItem = {
  key: string
  itemId: string
  portion: Portion | null
  quantity: number
  name: string
  unitPriceCents: number
}

const initialState: OnlineOrderActionState = {
  status: 'idle'
}

function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function buildQuantityKey(itemId: string, portion?: Portion | null) {
  return portion ? `${itemId}::${portion}` : itemId
}

function isPortionEnabled(item: Pick<MenuItem, 'half_price_cents' | 'full_price_cents'>) {
  return (item.half_price_cents ?? 0) > 0 && (item.full_price_cents ?? 0) > 0
}

function getCheckoutTitle(mode: OnlineMode) {
  if (mode === 'reservation') return 'Reserve table'
  if (mode === 'delivery') return 'Delivery details'
  return 'Takeaway details'
}

function getModeLabel(mode: OnlineMode) {
  if (mode === 'reservation') return 'Reserve table'
  if (mode === 'delivery') return 'Delivery'
  return 'Takeaway'
}

export default function OnlineOrderingExperience({
  categories,
  items,
  action
}: {
  categories: MenuCategory[]
  items: MenuItem[]
  action: (
    state: OnlineOrderActionState,
    formData: FormData
  ) => Promise<OnlineOrderActionState>
}) {
  const [state, formAction] = useActionState(action, initialState)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [note, setNote] = useState('')
  const [mode, setMode] = useState<OnlineMode>('takeaway')
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const orderFormId = 'online-order-form'
  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  )
  const filteredItems = useMemo(
    () => searchMenuItems(items, searchQuery, categoryNameById),
    [categoryNameById, items, searchQuery]
  )
  const filteredCategoryIds = useMemo(
    () => new Set(filteredItems.map((item) => item.category_id)),
    [filteredItems]
  )
  const categorySections = useMemo(
    () => categories.filter((category) => filteredCategoryIds.has(category.id)),
    [categories, filteredCategoryIds]
  )
  const itemsByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>(categorySections.map((category) => [category.id, []]))

    for (const item of filteredItems) {
      const list = map.get(item.category_id)
      if (list) {
        list.push(item)
      }
    }

    return map
  }, [categorySections, filteredItems])
  const selectedItems = useMemo<SelectedItem[]>(
    () =>
      items.flatMap((item) => {
        if (!isPortionEnabled(item)) {
          const quantity = quantities[buildQuantityKey(item.id)] ?? 0
          return quantity > 0
            ? [
                {
                  key: buildQuantityKey(item.id),
                  itemId: item.id,
                  portion: null,
                  quantity,
                  name: item.name,
                  unitPriceCents: item.price_cents
                }
              ]
            : []
        }

        const selected: SelectedItem[] = []
        const halfQuantity = quantities[buildQuantityKey(item.id, 'half')] ?? 0
        const fullQuantity = quantities[buildQuantityKey(item.id, 'full')] ?? 0

        if (halfQuantity > 0) {
          selected.push({
            key: buildQuantityKey(item.id, 'half'),
            itemId: item.id,
            portion: 'half',
            quantity: halfQuantity,
            name: `${item.name} (Half)`,
            unitPriceCents: item.half_price_cents ?? 0
          })
        }

        if (fullQuantity > 0) {
          selected.push({
            key: buildQuantityKey(item.id, 'full'),
            itemId: item.id,
            portion: 'full',
            quantity: fullQuantity,
            name: `${item.name} (Full)`,
            unitPriceCents: item.full_price_cents ?? 0
          })
        }

        return selected
      }),
    [items, quantities]
  )
  const totalCents = selectedItems.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0)

  useEffect(() => {
    if (state.status !== 'success') return

    setQuantities({})
    setNote('')
    setIsCheckoutOpen(false)
    setShowSuccess(true)
  }, [state.status])

  function adjustQuantity(itemId: string, delta: number, portion?: Portion | null) {
    setQuantities((current) => {
      const key = buildQuantityKey(itemId, portion ?? null)
      const nextQuantity = Math.max(0, (current[key] ?? 0) + delta)

      if (nextQuantity === 0) {
        const { [key]: _removed, ...rest } = current
        return rest
      }

      return {
        ...current,
        [key]: nextQuantity
      }
    })
  }

  return (
    <form id={orderFormId} action={formAction} className="sectionStack">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="note" value={note} />
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          selectedItems.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
            portion: item.portion ?? undefined
          }))
        )}
      />

      {showSuccess ? (
        <SectionCard tone="success">
          <p className="eyebrow">Request sent</p>
          <h2>The cafe team has your request</h2>
          <p>Staff will confirm it before it becomes a live POS order.</p>
        </SectionCard>
      ) : null}

      <SearchBar
        label="Menu search"
        placeholder="Search coffee, snacks, meals..."
        value={searchQuery}
        onChange={setSearchQuery}
        summary={`${filteredItems.length} item${filteredItems.length === 1 ? '' : 's'}`}
      />

      <div className="grid">
        {categorySections.map((category) => (
          <section className="menuCategoryCard" key={category.id}>
            <h2 className="menuCategoryTitle">{category.name}</h2>
            <div className="stack">
              {(itemsByCategory.get(category.id) ?? []).map((item) => {
                if (isPortionEnabled(item)) {
                  return (
                    <div className="stack" key={item.id}>
                      {(['half', 'full'] as const).map((portion) => {
                        const priceCents =
                          portion === 'half' ? item.half_price_cents ?? 0 : item.full_price_cents ?? 0
                        const quantity = quantities[buildQuantityKey(item.id, portion)] ?? 0

                        return (
                          <div className="menuItem" key={`${item.id}-${portion}`}>
                            <div className="menuItemHeader">
                              <div className="menuItemTitleBlock">
                                <h3>{item.name} ({portion === 'half' ? 'Half' : 'Full'})</h3>
                                {item.description ? <p>{item.description}</p> : null}
                              </div>
                            </div>
                            <div className="menuItemFooter">
                              <strong className="menuItemPrice">{toPrice(priceCents)}</strong>
                              <QuantityStepper
                                value={quantity}
                                decrementLabel={`Remove ${portion} ${item.name}`}
                                incrementLabel={`Add ${portion} ${item.name}`}
                                onDecrement={() => adjustQuantity(item.id, -1, portion)}
                                onIncrement={() => adjustQuantity(item.id, 1, portion)}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                }

                const quantity = quantities[buildQuantityKey(item.id)] ?? 0

                return (
                  <div className="menuItem" key={item.id}>
                    <div className="menuItemHeader">
                      <div className="menuItemTitleBlock">
                        <h3>{item.name}</h3>
                        {item.description ? <p>{item.description}</p> : null}
                      </div>
                    </div>
                    <div className="menuItemFooter">
                      <strong className="menuItemPrice">{toPrice(item.price_cents)}</strong>
                      <QuantityStepper
                        value={quantity}
                        decrementLabel={`Remove one ${item.name}`}
                        incrementLabel={`Add one ${item.name}`}
                        onDecrement={() => adjustQuantity(item.id, -1)}
                        onIncrement={() => adjustQuantity(item.id, 1)}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {selectedItems.length > 0 ? (
        <div className="guestFloatingOrderBar fixed inset-x-3 bottom-[max(12px,calc(env(safe-area-inset-bottom)+12px))] z-30 mx-auto flex w-[min(720px,calc(100vw-24px))] items-center justify-between gap-3 rounded-[22px] border border-border bg-[var(--panel-strong)] p-3 shadow-[0_16px_32px_rgb(var(--shadow-rgb)/0.12)] backdrop-blur-xl sm:inset-x-5 sm:w-[min(720px,calc(100vw-40px))]">
          <p className="m-0 min-w-0 text-sm font-semibold text-foreground">
            {selectedItems.length} item{selectedItems.length === 1 ? '' : 's'} - {toPrice(totalCents)}
          </p>
          <Button type="button" onClick={() => setIsCheckoutOpen(true)}>
            Place order
          </Button>
        </div>
      ) : null}

      <AppOverlaySheet
        open={isCheckoutOpen}
        onOpenChange={setIsCheckoutOpen}
        eyebrow="Checkout"
        title={getCheckoutTitle(mode)}
        description="Choose how the cafe should handle this request."
      >
        <div className="stack mt-0">
          <div className="requestTypeRow">
            {(['reservation', 'takeaway', 'delivery'] as const).map((nextMode) => (
              <label className="radioChoice" key={nextMode}>
                <input
                  type="radio"
                  name="mode-picker"
                  value={nextMode}
                  checked={mode === nextMode}
                  onChange={() => setMode(nextMode)}
                />
                <span>{getModeLabel(nextMode)}</span>
              </label>
            ))}
          </div>

          <SummaryRow variant="total">
            <span>Total</span>
            <strong>{toPrice(totalCents)}</strong>
          </SummaryRow>

          {selectedItems.map((item) => (
            <SummaryRow key={item.key}>
              <span>{item.name} x {item.quantity}</span>
              <strong>{toPrice(item.quantity * item.unitPriceCents)}</strong>
            </SummaryRow>
          ))}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="formField">
              <label htmlFor="online-customer-name">Name</label>
              <Input id="online-customer-name" name="customerName" form={orderFormId} required />
            </div>
            <div className="formField">
              <label htmlFor="online-customer-phone">Phone number</label>
              <Input id="online-customer-phone" name="customerPhone" form={orderFormId} inputMode="tel" required />
            </div>
          </div>

          <div className="formField">
            <label htmlFor="online-requested-at">
              {mode === 'reservation' ? 'Arrival time' : mode === 'delivery' ? 'Delivery time' : 'Pickup time'}
            </label>
            <Input id="online-requested-at" name="requestedAt" form={orderFormId} type="datetime-local" />
          </div>

          {mode === 'reservation' ? (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="formField">
                <label htmlFor="online-party-size">Party size</label>
                <Input id="online-party-size" name="partySize" form={orderFormId} type="number" min="1" required />
              </div>
              <div className="formField">
                <label htmlFor="online-seating">Seating preference</label>
                <Input id="online-seating" name="seatingPreference" form={orderFormId} placeholder="Optional" />
              </div>
            </div>
          ) : null}

          {mode === 'delivery' ? (
            <div className="formField">
              <label htmlFor="online-delivery-address">Delivery address</label>
              <Textarea id="online-delivery-address" name="deliveryAddress" form={orderFormId} rows={3} required />
            </div>
          ) : null}

          <div className="formField">
            <label htmlFor="online-note">Note</label>
            <Textarea
              id="online-note"
              rows={3}
              placeholder="Optional"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>

          <FormActionButton
            form={orderFormId}
            label="Send request"
            loadingLabel="Sending..."
            disabled={selectedItems.length === 0}
          />

          {state.status === 'error' ? <FlashMessage tone="error">{state.message}</FlashMessage> : null}
        </div>
      </AppOverlaySheet>
    </form>
  )
}

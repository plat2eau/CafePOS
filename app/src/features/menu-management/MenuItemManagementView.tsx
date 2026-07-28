'use client'

import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import type { AdminMenuCategory, AdminMenuItem } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ManagementActionBar,
  ManagementAvailabilitySwitch,
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementEmptyState,
  ManagementFormField,
  ManagementRowEditButton,
  ManagementRowSelector,
  ManagementTable,
  ManagementToolbar,
  useSuccessToast
} from '@/features/management-ui'
import { groupMenuItemsByCategory, toRupees } from '@/features/menu-management/helpers'
import {
  initialMenuItemFormState,
  type MenuItemFormState
} from '@/features/menu-management/types'

type ItemAction = (
  previousState: MenuItemFormState,
  formData: FormData
) => Promise<MenuItemFormState>

type MenuItemManagementViewProps = {
  categories: AdminMenuCategory[]
  createAction: ItemAction
  items: AdminMenuItem[]
  updateAction: ItemAction
  updateAvailabilityAction: ItemAction
}

type ItemFormMode = 'create' | 'edit' | null

function StateMessage({ state }: { state: MenuItemFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function CategorySelect({
  categories,
  id,
  defaultValue
}: {
  categories: AdminMenuCategory[]
  id: string
  defaultValue?: string
}) {
  return (
    <select
      id={id}
      className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
      name="categoryId"
      defaultValue={defaultValue}
      aria-label="Category"
      required
    >
      <option value="">Choose category</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  )
}

function ItemFields({
  categories,
  item
}: {
  categories: AdminMenuCategory[]
  item?: AdminMenuItem
}) {
  return (
    <>
      <ManagementFormField
        htmlFor="item-category"
        label="Category"
        description="Group this item under an active menu category."
      >
        <CategorySelect id="item-category" categories={categories} defaultValue={item?.categoryId} />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-name" label="Item name" description="Name shown to staff and guests.">
        <Input id="item-name" name="name" defaultValue={item?.name ?? ''} placeholder="Item name" required />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-price" label="Base price" description="Default selling price in rupees.">
        <Input id="item-price" name="price" type="number" min={0} step="0.01" defaultValue={toRupees(item?.priceCents ?? 0)} placeholder="Base price" required />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-half-price" label="Half price" description="Optional smaller portion price.">
        <Input id="item-half-price" name="halfPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.halfPriceCents ?? null)} placeholder="Half price" />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-full-price" label="Full price" description="Optional larger portion price.">
        <Input id="item-full-price" name="fullPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.fullPriceCents ?? null)} placeholder="Full price" />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-sort-order" label="Sort order" description="Lower numbers appear earlier.">
        <Input id="item-sort-order" name="sortOrder" type="number" min={0} defaultValue={item?.sortOrder ?? 0} />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-description" label="Description" description="Optional note shown with the item.">
        <Input id="item-description" name="description" defaultValue={item?.description ?? ''} placeholder="Description" />
      </ManagementFormField>
      <ManagementFormField htmlFor="item-available" label="Availability" description="Show this item in ordering menus.">
        <label className="flex min-h-10 items-center gap-2 text-sm font-semibold">
          <input id="item-available" name="isAvailable" type="checkbox" defaultChecked={item?.isAvailable ?? true} />
          Available
        </label>
      </ManagementFormField>
    </>
  )
}

function ItemEditorForm({
  action,
  categories,
  item,
  mode,
  onCancel
}: {
  action: ItemAction
  categories: AdminMenuCategory[]
  item?: AdminMenuItem
  mode: Exclude<ItemFormMode, null>
  onCancel: () => void
}) {
  const [state, formAction, isPending] = useActionState(action, initialMenuItemFormState)

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      {item ? <input type="hidden" name="itemId" value={item.id} /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <ItemFields categories={categories} item={item} />
      </div>
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : mode === 'create' ? 'Create item' : 'Save item'}
        </Button>
      </ManagementDrawerFooter>
    </form>
  )
}

function ItemAvailabilityToggle({
  item,
  updateAvailabilityAction
}: {
  item: AdminMenuItem
  updateAvailabilityAction: ItemAction
}) {
  const [availabilityState, availabilityFormAction, isAvailabilityPending] = useActionState(
    updateAvailabilityAction,
    initialMenuItemFormState
  )
  const formRef = useRef<HTMLFormElement>(null)
  const nextAvailabilityRef = useRef<HTMLInputElement>(null)
  useSuccessToast(availabilityState)

  function submitAvailability(isAvailable: boolean) {
    if (nextAvailabilityRef.current) {
      nextAvailabilityRef.current.value = String(isAvailable)
    }

    formRef.current?.requestSubmit()
  }

  return (
    <div className="flex flex-col gap-1">
      <form action={availabilityFormAction} ref={formRef}>
        <input type="hidden" name="itemId" value={item.id} />
        <input ref={nextAvailabilityRef} type="hidden" name="isAvailable" value={String(item.isAvailable)} />
        <ManagementAvailabilitySwitch
          checked={item.isAvailable}
          isPending={isAvailabilityPending}
          label={`${item.isAvailable ? 'Hide' : 'Show'} ${item.name}`}
          onCheckedChange={submitAvailability}
        />
      </form>
      {!availabilityState.ok && availabilityState.message ? (
        <p className="m-0 text-sm text-destructive">{availabilityState.message}</p>
      ) : null}
    </div>
  )
}

function MenuItemGroupTable({
  group,
  selectedId,
  updateAvailabilityAction,
  onEdit,
  onSelect
}: {
  group: { key: string; title: string; items: AdminMenuItem[] }
  selectedId: string | null
  updateAvailabilityAction: ItemAction
  onEdit: (itemId: string) => void
  onSelect: (itemId: string) => void
}) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`menu-category-group-${group.key}`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id={`menu-category-group-${group.key}`} className="m-0 text-lg font-semibold">
          {group.title}
        </h2>
        <span className="text-sm text-muted-foreground">
          {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
        </span>
      </div>
      <ManagementTable
        rows={group.items}
        getRowKey={(item) => item.id}
        emptyState={null}
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            render: (item) => (
              <ManagementRowSelector
                checked={selectedId === item.id}
                value={item.id}
                ariaLabel={`Select ${item.name}`}
                onSelect={() => onSelect(item.id)}
              />
            )
          },
          {
            key: 'item',
            header: 'Item',
            render: (item) => (
              <div className="flex min-w-[180px] flex-col gap-1">
                <strong>{item.name}</strong>
                <span className="text-sm text-muted-foreground">{item.categoryName}</span>
              </div>
            )
          },
          {
            key: 'status',
            header: 'Availability',
            render: (item) => (
              <ItemAvailabilityToggle
                item={item}
                updateAvailabilityAction={updateAvailabilityAction}
              />
            )
          },
          {
            key: 'price',
            header: 'Price',
            render: (item) => toRupees(item.priceCents)
          },
          {
            key: 'edit',
            header: '',
            className: 'w-10 text-right',
            render: (item) => (
              <ManagementRowEditButton label={`Edit ${item.name}`} onClick={() => onEdit(item.id)} />
            )
          }
        ]}
      />
    </section>
  )
}

export function MenuItemManagementView({
  categories,
  createAction,
  items,
  updateAction,
  updateAvailabilityAction
}: MenuItemManagementViewProps) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null)
  const [formMode, setFormMode] = useState<ItemFormMode>(null)
  const [itemOrder, setItemOrder] = useState(() => items.map((item) => item.id))
  const activeCategories = categories.filter((category) => category.isActive)
  const orderedItems = useMemo(() => {
    const itemsById = new Map(items.map((item) => [item.id, item]))
    const ordered = itemOrder.flatMap((itemId) => {
      const item = itemsById.get(itemId)

      return item ? [item] : []
    })
    const orderedIds = new Set(ordered.map((item) => item.id))
    const newItems = items.filter((item) => !orderedIds.has(item.id))

    return [...ordered, ...newItems]
  }, [itemOrder, items])
  const selectedItem = orderedItems.find((item) => item.id === selectedId) ?? null
  const editorAction = formMode === 'edit' ? updateAction : createAction

  useEffect(() => {
    setItemOrder((currentOrder) => {
      const nextItemIds = items.map((item) => item.id)
      const nextItemIdSet = new Set(nextItemIds)
      const retainedOrder = currentOrder.filter((itemId) => nextItemIdSet.has(itemId))
      const currentOrderSet = new Set(currentOrder)
      const newItemIds = nextItemIds.filter((itemId) => !currentOrderSet.has(itemId))
      const nextOrder = [...retainedOrder, ...newItemIds]

      return nextOrder.length === currentOrder.length &&
        nextOrder.every((itemId, index) => itemId === currentOrder[index])
        ? currentOrder
        : nextOrder
    })
  }, [items])

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return normalizedQuery
      ? orderedItems.filter((item) =>
          `${item.name} ${item.categoryName}`.toLowerCase().includes(normalizedQuery)
        )
      : orderedItems
  }, [orderedItems, query])
  const groupedItems = useMemo(
    () => groupMenuItemsByCategory(categories, filteredItems),
    [categories, filteredItems]
  )
  const drawerTitle = formMode === 'edit' ? 'Edit item' : 'Create item'

  return (
    <div className="flex flex-col gap-4">
      <ManagementActionBar
        actions={
          <>
            <Button type="button" onClick={() => setFormMode('create')}>
              Create
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!selectedItem}
              onClick={() => setFormMode('edit')}
            >
              Edit
            </Button>
          </>
        }
      />
      <ManagementDrawer
        open={Boolean(formMode)}
        onOpenChange={(open) => {
          if (!open) {
            setFormMode(null)
          }
        }}
        title={drawerTitle}
        description="Manage item details, pricing, category, and availability."
        size="wide"
      >
        {formMode ? (
          <ItemEditorForm
            key={`${formMode}-${selectedItem?.id ?? 'new'}`}
            action={editorAction}
            categories={formMode === 'edit' ? categories : activeCategories}
            item={formMode === 'edit' ? selectedItem ?? undefined : undefined}
            mode={formMode}
            onCancel={() => setFormMode(null)}
          />
        ) : null}
      </ManagementDrawer>
      <ManagementToolbar>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search menu items"
          aria-label="Search menu items"
        />
      </ManagementToolbar>
      {groupedItems.length === 0 ? (
        <ManagementEmptyState title="No menu items" description="Create an item to start selling it." />
      ) : (
        <div className="flex flex-col gap-6">
          {groupedItems.map((group) => (
            <MenuItemGroupTable
              key={group.key}
              group={group}
              selectedId={selectedId}
              updateAvailabilityAction={updateAvailabilityAction}
              onEdit={(itemId) => {
                setSelectedId(itemId)
                setFormMode('edit')
              }}
              onSelect={setSelectedId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

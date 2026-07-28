'use client'

import { useActionState, useMemo, useState } from 'react'
import type { AdminMenuCategory, AdminMenuItem } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ManagementEmptyState, ManagementTable } from '@/features/management-ui'
import { toRupees } from '@/features/menu-management/helpers'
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
  return state.message ? (
    <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
  ) : null
}

function CategorySelect({
  categories,
  defaultValue
}: {
  categories: AdminMenuCategory[]
  defaultValue?: string
}) {
  return (
    <select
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
      <CategorySelect categories={categories} defaultValue={item?.categoryId} />
      <Input name="name" defaultValue={item?.name ?? ''} placeholder="Item name" aria-label="Item name" required />
      <Input name="price" type="number" min={0} step="0.01" defaultValue={toRupees(item?.priceCents ?? 0)} placeholder="Base price" aria-label="Base price" required />
      <Input name="halfPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.halfPriceCents ?? null)} placeholder="Half price" aria-label="Half price" />
      <Input name="fullPrice" type="number" min={0} step="0.01" defaultValue={toRupees(item?.fullPriceCents ?? null)} placeholder="Full price" aria-label="Full price" />
      <Input name="sortOrder" type="number" min={0} defaultValue={item?.sortOrder ?? 0} aria-label="Sort order" />
      <Input name="description" defaultValue={item?.description ?? ''} placeholder="Description" aria-label="Description" />
      <label className="flex min-h-10 items-center gap-2 text-sm font-semibold">
        <input name="isAvailable" type="checkbox" defaultChecked={item?.isAvailable ?? true} />
        Available
      </label>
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
    <form action={formAction} className="grid gap-3 rounded-lg border border-border bg-card p-3 lg:grid-cols-4">
      {item ? <input type="hidden" name="itemId" value={item.id} /> : null}
      <ItemFields categories={categories} item={item} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : mode === 'create' ? 'Create item' : 'Save item'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <div className="lg:col-span-4">
        <StateMessage state={state} />
      </div>
    </form>
  )
}

function ItemAvailabilityForm({
  item,
  updateAvailabilityAction
}: {
  item: AdminMenuItem | null
  updateAvailabilityAction: ItemAction
}) {
  const [availabilityState, availabilityFormAction, isAvailabilityPending] = useActionState(
    updateAvailabilityAction,
    initialMenuItemFormState
  )

  if (!item) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <form action={availabilityFormAction}>
        <input type="hidden" name="itemId" value={item.id} />
        <input type="hidden" name="isAvailable" value={String(!item.isAvailable)} />
        <Button type="submit" variant="outline" disabled={isAvailabilityPending}>
          {item.isAvailable ? 'Delete' : 'Restore'}
        </Button>
      </form>
      <StateMessage state={availabilityState} />
    </div>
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
  const activeCategories = categories.filter((category) => category.isActive)
  const selectedItem = items.find((item) => item.id === selectedId) ?? null
  const editorAction = formMode === 'edit' ? updateAction : createAction
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return normalizedQuery
      ? items.filter((item) =>
          `${item.name} ${item.categoryName}`.toLowerCase().includes(normalizedQuery)
        )
      : items
  }, [items, query])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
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
          <ItemAvailabilityForm item={selectedItem} updateAvailabilityAction={updateAvailabilityAction} />
          <span className="ml-auto text-sm text-muted-foreground">
            {selectedItem ? `Selected: ${selectedItem.name}` : 'Select an item'}
          </span>
        </div>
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
      </div>
      <div className="rounded-lg border border-border bg-card p-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search menu items"
          aria-label="Search menu items"
        />
      </div>
      <ManagementTable
        rows={filteredItems}
        getRowKey={(item) => item.id}
        emptyState={<ManagementEmptyState title="No menu items" description="Create an item to start selling it." />}
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            render: (item) => (
              <input
                type="radio"
                name="selectedMenuItem"
                checked={selectedId === item.id}
                aria-label={`Select ${item.name}`}
                onChange={() => setSelectedId(item.id)}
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
            header: 'Status',
            render: (item) => (
              <Badge variant={item.isAvailable ? 'success' : 'muted'}>
                {item.isAvailable ? 'Available' : 'Hidden'}
              </Badge>
            )
          },
          {
            key: 'price',
            header: 'Price',
            render: (item) => toRupees(item.priceCents)
          }
        ]}
      />
    </div>
  )
}

'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import type { AdminMenuCategory } from '@cafepos/backend-contract'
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
  useSuccessToast
} from '@/features/management-ui'
import {
  initialMenuCategoryFormState,
  type MenuCategoryFormState
} from '@/features/menu-management/types'

type CategoryAction = (
  previousState: MenuCategoryFormState,
  formData: FormData
) => Promise<MenuCategoryFormState>

type CategoryOrderAction = (categoryIds: string[]) => Promise<MenuCategoryFormState>

type MenuCategoryManagementViewProps = {
  categories: AdminMenuCategory[]
  createAction: CategoryAction
  updateAction: CategoryAction
  updateOrderAction: CategoryOrderAction
  updateStatusAction: CategoryAction
}

type CategoryFormMode = 'create' | 'edit' | null

function StateMessage({ state }: { state: MenuCategoryFormState }) {
  useSuccessToast(state)

  return !state.ok && state.message ? <Alert variant="destructive">{state.message}</Alert> : null
}

function CategoryEditorForm({
  action,
  category,
  defaultSortOrder,
  mode,
  onCancel
}: {
  action: CategoryAction
  category?: AdminMenuCategory
  defaultSortOrder: number
  mode: Exclude<CategoryFormMode, null>
  onCancel: () => void
}) {
  const [state, formAction, isPending] = useActionState(action, initialMenuCategoryFormState)

  useEffect(() => {
    if (!state.ok) return

    const timeoutId = window.setTimeout(onCancel, 0)

    return () => window.clearTimeout(timeoutId)
  }, [onCancel, state.ok])

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      {category ? <input type="hidden" name="categoryId" value={category.id} /> : null}
      <input type="hidden" name="sortOrder" value={category?.sortOrder ?? defaultSortOrder} />
      <ManagementFormField
        htmlFor="category-name"
        label="Category name"
        description="Name shown on ordering menus."
        error={state.fieldErrors?.name}
      >
        <Input
          id="category-name"
          name="name"
          defaultValue={category?.name ?? ''}
          placeholder="Category name"
        />
      </ManagementFormField>
      <StateMessage state={state} />
      <ManagementDrawerFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : mode === 'create' ? 'Create' : 'Save'}
        </Button>
      </ManagementDrawerFooter>
    </form>
  )
}

function CategoryAvailabilityToggle({
  category,
  updateStatusAction
}: {
  category: AdminMenuCategory
  updateStatusAction: CategoryAction
}) {
  const [state, formAction, isPending] = useActionState(
    updateStatusAction,
    initialMenuCategoryFormState
  )
  const formRef = useRef<HTMLFormElement>(null)
  const nextStatusRef = useRef<HTMLInputElement>(null)
  useSuccessToast(state)

  function submitStatus(isActive: boolean) {
    if (nextStatusRef.current) {
      nextStatusRef.current.value = String(isActive)
    }

    formRef.current?.requestSubmit()
  }

  return (
    <div className="flex flex-col gap-1">
      <form action={formAction} ref={formRef}>
        <input type="hidden" name="categoryId" value={category.id} />
        <input ref={nextStatusRef} type="hidden" name="isActive" value={String(category.isActive)} />
        <ManagementAvailabilitySwitch
          checked={category.isActive}
          isPending={isPending}
          label={`${category.isActive ? 'Hide' : 'Show'} ${category.name}`}
          onCheckedChange={submitStatus}
        />
      </form>
      {!state.ok && state.message ? (
        <p className="m-0 text-sm text-destructive">{state.message}</p>
      ) : null}
    </div>
  )
}

export function MenuCategoryManagementView({
  categories,
  createAction,
  updateAction,
  updateOrderAction,
  updateStatusAction
}: MenuCategoryManagementViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(categories[0]?.id ?? null)
  const [formMode, setFormMode] = useState<CategoryFormMode>(null)
  const [orderedCategories, setOrderedCategories] = useState(categories)
  const [orderState, setOrderState] = useState<MenuCategoryFormState>(initialMenuCategoryFormState)
  const [isReordering, startReorderTransition] = useTransition()
  const selectedCategory = orderedCategories.find((category) => category.id === selectedId) ?? null
  const editorAction = formMode === 'edit' ? updateAction : createAction
  const drawerTitle = formMode === 'edit' ? 'Edit category' : 'Create category'
  const defaultSortOrder =
    orderedCategories.length > 0
      ? Math.max(...orderedCategories.map((category) => category.sortOrder)) + 10
      : 0

  useEffect(() => {
    setOrderedCategories(categories)
  }, [categories])

  function handleReorder(nextCategories: AdminMenuCategory[]) {
    const previousCategories = orderedCategories

    setOrderedCategories(nextCategories)
    setOrderState(initialMenuCategoryFormState)
    startReorderTransition(async () => {
      const result = await updateOrderAction(nextCategories.map((category) => category.id))

      setOrderState(result)
      if (!result.ok) {
        setOrderedCategories(previousCategories)
      }
    })
  }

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
              disabled={!selectedCategory}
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
        description="Manage category naming and menu sort order."
      >
        {formMode ? (
          <CategoryEditorForm
            key={`${formMode}-${selectedCategory?.id ?? 'new'}`}
            action={editorAction}
            category={formMode === 'edit' ? selectedCategory ?? undefined : undefined}
            defaultSortOrder={defaultSortOrder}
            mode={formMode}
            onCancel={() => setFormMode(null)}
          />
        ) : null}
      </ManagementDrawer>
      <StateMessage state={orderState} />
      <ManagementTable
        rows={orderedCategories}
        getRowKey={(category) => category.id}
        selectedRowKey={selectedId}
        emptyState={
          <ManagementEmptyState
            title="No menu categories"
            description="Create the first category to start organizing menu items."
          />
        }
        sortable={{
          disabled: isReordering,
          label: (category) => `Reorder ${category.name}`,
          onReorder: handleReorder
        }}
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            hideable: false,
            render: (category) => (
              <ManagementRowSelector
                checked={selectedId === category.id}
                value={category.id}
                ariaLabel={`Select ${category.name}`}
                onSelect={() => setSelectedId(category.id)}
              />
            )
          },
          {
            key: 'category',
            header: 'Category',
            searchValue: (category) => `${category.name} ${category.id}`,
            sortValue: (category) => category.name,
            render: (category) => (
              <div className="flex min-w-[180px] flex-col gap-1">
                <strong>{category.name}</strong>
                <span className="text-sm text-muted-foreground">{category.id}</span>
              </div>
            )
          },
          {
            key: 'availability',
            header: 'Availability',
            searchValue: (category) => category.isActive ? 'active available visible' : 'inactive unavailable hidden',
            sortValue: (category) => category.isActive,
            render: (category) => (
              <CategoryAvailabilityToggle
                category={category}
                updateStatusAction={updateStatusAction}
              />
            )
          },
          {
            key: 'edit',
            header: '',
            className: 'w-10 text-right',
            hideable: false,
            render: (category) => (
              <ManagementRowEditButton
                label={`Edit ${category.name}`}
                onClick={() => {
                  setSelectedId(category.id)
                  setFormMode('edit')
                }}
              />
            )
          }
        ]}
      />
    </div>
  )
}

'use client'

import { useActionState, useRef, useState } from 'react'
import type { AdminMenuCategory } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ManagementDestructiveDialog, ManagementEmptyState, ManagementTable } from '@/features/management-ui'
import {
  initialMenuCategoryFormState,
  type MenuCategoryFormState
} from '@/features/menu-management/types'

type CategoryAction = (
  previousState: MenuCategoryFormState,
  formData: FormData
) => Promise<MenuCategoryFormState>

type MenuCategoryManagementViewProps = {
  categories: AdminMenuCategory[]
  createAction: CategoryAction
  updateAction: CategoryAction
  updateStatusAction: CategoryAction
}

type CategoryFormMode = 'create' | 'edit' | null

function StateMessage({ state }: { state: MenuCategoryFormState }) {
  return state.message ? (
    <Alert variant={state.ok ? 'success' : 'destructive'}>{state.message}</Alert>
  ) : null
}

function CategoryEditorForm({
  action,
  category,
  mode,
  onCancel
}: {
  action: CategoryAction
  category?: AdminMenuCategory
  mode: Exclude<CategoryFormMode, null>
  onCancel: () => void
}) {
  const [state, formAction, isPending] = useActionState(action, initialMenuCategoryFormState)

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:items-start">
      {category ? <input type="hidden" name="categoryId" value={category.id} /> : null}
      <div className="flex flex-col gap-2">
        <Input
          name="name"
          defaultValue={category?.name ?? ''}
          placeholder="Category name"
          aria-label="Category name"
        />
        {state.fieldErrors?.name ? <p className="text-sm text-destructive">{state.fieldErrors.name}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Input
          name="sortOrder"
          type="number"
          min={0}
          defaultValue={category?.sortOrder ?? 0}
          aria-label="Sort order"
        />
        {state.fieldErrors?.sortOrder ? <p className="text-sm text-destructive">{state.fieldErrors.sortOrder}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isPending} data-loading={isPending ? 'true' : undefined}>
          {isPending ? 'Saving...' : mode === 'create' ? 'Create' : 'Save'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <div className="sm:col-span-3">
        <StateMessage state={state} />
      </div>
    </form>
  )
}

function CategoryStatusForm({
  category,
  updateStatusAction
}: {
  category: AdminMenuCategory | null
  updateStatusAction: CategoryAction
}) {
  const [statusState, statusFormAction, isStatusPending] = useActionState(
    updateStatusAction,
    initialMenuCategoryFormState
  )
  const statusFormRef = useRef<HTMLFormElement>(null)

  if (!category) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <form action={statusFormAction} ref={statusFormRef}>
        <input type="hidden" name="categoryId" value={category.id} />
        <input type="hidden" name="isActive" value={String(!category.isActive)} />
        {category.isActive ? (
          <ManagementDestructiveDialog
            title="Delete category?"
            description="This hides the category from guest and staff ordering menus. Existing order history remains unchanged."
            actionLabel="Delete"
            onConfirm={() => statusFormRef.current?.requestSubmit()}
          >
            <Button type="button" variant="outline" disabled={isStatusPending}>
              Delete
            </Button>
          </ManagementDestructiveDialog>
        ) : (
          <Button type="submit" variant="secondary" disabled={isStatusPending}>
            Restore
          </Button>
        )}
      </form>
      <StateMessage state={statusState} />
    </div>
  )
}

export function MenuCategoryManagementView({
  categories,
  createAction,
  updateAction,
  updateStatusAction
}: MenuCategoryManagementViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(categories[0]?.id ?? null)
  const [formMode, setFormMode] = useState<CategoryFormMode>(null)
  const selectedCategory = categories.find((category) => category.id === selectedId) ?? null
  const editorAction = formMode === 'edit' ? updateAction : createAction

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
            disabled={!selectedCategory}
            onClick={() => setFormMode('edit')}
          >
            Edit
          </Button>
          <CategoryStatusForm
            category={selectedCategory}
            updateStatusAction={updateStatusAction}
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {selectedCategory ? `Selected: ${selectedCategory.name}` : 'Select a category'}
          </span>
        </div>
        {formMode ? (
          <CategoryEditorForm
            key={`${formMode}-${selectedCategory?.id ?? 'new'}`}
            action={editorAction}
            category={formMode === 'edit' ? selectedCategory ?? undefined : undefined}
            mode={formMode}
            onCancel={() => setFormMode(null)}
          />
        ) : null}
      </div>
      <ManagementTable
        rows={categories}
        getRowKey={(category) => category.id}
        emptyState={
          <ManagementEmptyState
            title="No menu categories"
            description="Create the first category to start organizing menu items."
          />
        }
        columns={[
          {
            key: 'select',
            header: '',
            className: 'w-10',
            render: (category) => (
              <input
                type="radio"
                name="selectedCategory"
                checked={selectedId === category.id}
                aria-label={`Select ${category.name}`}
                onChange={() => setSelectedId(category.id)}
              />
            )
          },
          {
            key: 'category',
            header: 'Category',
            render: (category) => (
              <div className="flex min-w-[180px] flex-col gap-1">
                <strong>{category.name}</strong>
                <span className="text-sm text-muted-foreground">{category.id}</span>
              </div>
            )
          },
          {
            key: 'status',
            header: 'Status',
            render: (category) => (
              <Badge variant={category.isActive ? 'success' : 'muted'}>
                {category.isActive ? 'Active' : 'Inactive'}
              </Badge>
            )
          },
          {
            key: 'sort',
            header: 'Sort',
            render: (category) => category.sortOrder
          }
        ]}
      />
    </div>
  )
}

'use client'

import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { AdminMenuCategory } from '@cafepos/backend-contract'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  ManagementActionBar,
  ManagementAvailabilitySwitch,
  ManagementDrawer,
  ManagementDrawerFooter,
  ManagementEmptyState,
  ManagementFormField,
  ManagementRowEditButton,
  ManagementRowSelector,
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

function SortableCategoryRow({
  category,
  isSelected,
  isReordering,
  onEdit,
  onSelect,
  updateStatusAction
}: {
  category: AdminMenuCategory
  isSelected: boolean
  isReordering: boolean
  onEdit: () => void
  onSelect: () => void
  updateStatusAction: CategoryAction
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: category.id, disabled: isReordering })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      data-state={isSelected ? 'selected' : undefined}
      className={isDragging ? 'relative z-10 bg-card shadow-lg' : undefined}
    >
      <TableCell className="w-10">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 cursor-grab rounded-none border-0 bg-transparent p-0 text-primary shadow-none outline-none ring-0 transition-colors hover:bg-transparent hover:text-[rgb(var(--accent-rgb))] focus-visible:ring-0 focus-visible:ring-offset-0 active:cursor-grabbing"
          aria-label={`Reorder ${category.name}`}
          disabled={isReordering}
          {...attributes}
          {...listeners}
        >
          <CategorySortHandleIcon />
        </Button>
      </TableCell>
      <TableCell className="w-10">
        <ManagementRowSelector
          checked={isSelected}
          value={category.id}
          ariaLabel={`Select ${category.name}`}
          onSelect={onSelect}
        />
      </TableCell>
      <TableCell>
        <div className="flex min-w-[180px] flex-col gap-1">
          <strong>{category.name}</strong>
          <span className="text-sm text-muted-foreground">{category.id}</span>
        </div>
      </TableCell>
      <TableCell>
        <CategoryAvailabilityToggle
          category={category}
          updateStatusAction={updateStatusAction}
        />
      </TableCell>
      <TableCell className="w-10 text-right">
        <ManagementRowEditButton label={`Edit ${category.name}`} onClick={onEdit} />
      </TableCell>
    </TableRow>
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

function CategorySortHandleIcon() {
  return (
    <span className="relative block size-5" aria-hidden="true">
      <span className="absolute left-1/2 top-0 h-1.5 w-px -translate-x-1/2 bg-current" />
      <span className="absolute left-[7px] top-0 size-1.5 rotate-45 border-l border-t border-current" />
      <span className="absolute left-[1px] top-[7px] h-px w-5 bg-current" />
      <span className="absolute left-[1px] top-[11px] h-px w-5 bg-current" />
      <span className="absolute bottom-0 left-1/2 h-1.5 w-px -translate-x-1/2 bg-current" />
      <span className="absolute bottom-0 left-[7px] size-1.5 rotate-45 border-b border-r border-current" />
    </span>
  )
}

function SortableCategoryTable({
  categories,
  isReordering,
  selectedId,
  onEdit,
  onReorder,
  onSelect,
  updateStatusAction
}: {
  categories: AdminMenuCategory[]
  isReordering: boolean
  selectedId: string | null
  onEdit: (categoryId: string) => void
  onReorder: (categories: AdminMenuCategory[]) => void
  onSelect: (categoryId: string) => void
  updateStatusAction: CategoryAction
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event

    if (!over || active.id === over.id) {
      return
    }

    const oldIndex = categories.findIndex((category) => category.id === active.id)
    const newIndex = categories.findIndex((category) => category.id === over.id)

    if (oldIndex === -1 || newIndex === -1) {
      return
    }

    onReorder(arrayMove(categories, oldIndex, newIndex))
  }

  if (categories.length === 0) {
    return (
      <ManagementEmptyState
        title="No menu categories"
        description="Create the first category to start organizing menu items."
      />
    )
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead className="w-10" />
              <TableHead>Category</TableHead>
              <TableHead>Availability</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <SortableContext
              items={categories.map((category) => category.id)}
              strategy={verticalListSortingStrategy}
            >
              {categories.map((category) => (
                <SortableCategoryRow
                  key={category.id}
                  category={category}
                  isSelected={selectedId === category.id}
                  isReordering={isReordering}
                  onEdit={() => onEdit(category.id)}
                  onSelect={() => onSelect(category.id)}
                  updateStatusAction={updateStatusAction}
                />
              ))}
            </SortableContext>
          </TableBody>
        </Table>
      </DndContext>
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
      <SortableCategoryTable
        categories={orderedCategories}
        isReordering={isReordering}
        selectedId={selectedId}
        onEdit={(categoryId) => {
          setSelectedId(categoryId)
          setFormMode('edit')
        }}
        onReorder={handleReorder}
        onSelect={setSelectedId}
        updateStatusAction={updateStatusAction}
      />
    </div>
  )
}

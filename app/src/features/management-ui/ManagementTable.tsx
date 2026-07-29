'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  closestCenter,
  DndContext,
  DragOverlay,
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
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export type ManagementTableColumn<Row> = {
  key: string
  header: string
  className?: string
  render: (row: Row) => ReactNode
}

export type ManagementTableGroup<Row> = {
  key: string
  title: string
  rows: Row[]
  description?: ReactNode
}

export type ManagementTableReorderMeta<Row> = {
  activeRow: Row
  overRow: Row
  sourceGroupKey?: string
  targetGroupKey?: string
}

type ManagementTableProps<Row> = {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  emptyState: ReactNode
  groups?: Array<ManagementTableGroup<Row>>
  rows?: Row[]
  rowClassName?: (row: Row) => string | undefined
  selectedRowKey?: string | null
  sortable?: {
    disabled?: boolean
    label: (row: Row) => string
    onReorder: (rows: Row[], meta: ManagementTableReorderMeta<Row>) => void
  }
}

function SortHandleIcon() {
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

function ManagementTableHeader<Row>({
  columns,
  isSortable
}: {
  columns: Array<ManagementTableColumn<Row>>
  isSortable: boolean
}) {
  return (
    <TableHeader>
      <TableRow>
        {isSortable ? <TableHead className="w-10" /> : null}
        {columns.map((column) => (
          <TableHead key={column.key} className={column.className}>
            {column.header}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  )
}

function ManagementTableCells<Row>({
  columns,
  row
}: {
  columns: Array<ManagementTableColumn<Row>>
  row: Row
}) {
  return (
    <>
      {columns.map((column) => (
        <TableCell key={column.key} className={column.className}>
          {column.render(row)}
        </TableCell>
      ))}
    </>
  )
}

function SortableManagementTableRow<Row>({
  columns,
  getRowKey,
  isDisabled,
  isSelected,
  label,
  row,
  rowClassName
}: {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  isDisabled: boolean
  isSelected: boolean
  label: string
  row: Row
  rowClassName?: (row: Row) => string | undefined
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: getRowKey(row),
    disabled: isDisabled
  })
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      data-state={isSelected ? 'selected' : undefined}
      className={cn(rowClassName?.(row), isDragging ? 'relative z-10 bg-card shadow-lg' : undefined)}
    >
      <TableCell className="w-10">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 cursor-grab rounded-none border-0 bg-transparent p-0 text-primary shadow-none outline-none ring-0 transition-colors hover:bg-transparent hover:text-[rgb(var(--accent-rgb))] focus-visible:ring-0 focus-visible:ring-offset-0 active:cursor-grabbing"
          aria-label={label}
          disabled={isDisabled}
          {...attributes}
          {...listeners}
        >
          <SortHandleIcon />
        </Button>
      </TableCell>
      <ManagementTableCells columns={columns} row={row} />
    </TableRow>
  )
}

function ManagementTableRow<Row>({
  columns,
  getRowKey,
  isSelected,
  row,
  rowClassName
}: {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  isSelected: boolean
  row: Row
  rowClassName?: (row: Row) => string | undefined
}) {
  return (
    <TableRow
      key={getRowKey(row)}
      data-state={isSelected ? 'selected' : undefined}
      className={cn(rowClassName?.(row))}
    >
      <ManagementTableCells columns={columns} row={row} />
    </TableRow>
  )
}

function ManagementTableDragOverlay<Row>({
  columns,
  row
}: {
  columns: Array<ManagementTableColumn<Row>>
  row: Row
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-[rgb(var(--accent-rgb)/0.35)] bg-card shadow-xl">
      <Table>
        <TableBody>
          <TableRow className="border-0 bg-card">
            <TableCell className="w-10">
              <SortHandleIcon />
            </TableCell>
            <ManagementTableCells columns={columns} row={row} />
          </TableRow>
        </TableBody>
      </Table>
    </div>
  )
}

function ManagementTableFrame<Row>({
  columns,
  getRowKey,
  rows,
  rowClassName,
  selectedRowKey,
  sortable
}: {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  rows: Row[]
  rowClassName?: (row: Row) => string | undefined
  selectedRowKey?: string | null
  sortable?: ManagementTableProps<Row>['sortable']
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )
  const isSortable = Boolean(sortable)
  const [activeRow, setActiveRow] = useState<Row | null>(null)

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveRow(null)

    if (!over || active.id === over.id || !sortable) {
      return
    }

    const oldIndex = rows.findIndex((row) => getRowKey(row) === String(active.id))
    const newIndex = rows.findIndex((row) => getRowKey(row) === String(over.id))

    if (oldIndex === -1 || newIndex === -1) {
      return
    }

    sortable.onReorder(arrayMove(rows, oldIndex, newIndex), {
      activeRow: rows[oldIndex],
      overRow: rows[newIndex]
    })
  }

  const table = (
    <Table>
      <ManagementTableHeader columns={columns} isSortable={isSortable} />
      <TableBody>
        {isSortable ? (
          <SortableContext items={rows.map(getRowKey)} strategy={verticalListSortingStrategy}>
            {rows.map((row) => (
              <SortableManagementTableRow
                key={getRowKey(row)}
                columns={columns}
                getRowKey={getRowKey}
                isDisabled={sortable?.disabled ?? false}
                isSelected={selectedRowKey === getRowKey(row)}
                label={sortable?.label(row) ?? 'Reorder row'}
                row={row}
                rowClassName={rowClassName}
              />
            ))}
          </SortableContext>
        ) : (
          rows.map((row) => (
            <ManagementTableRow
              key={getRowKey(row)}
              columns={columns}
              getRowKey={getRowKey}
              isSelected={selectedRowKey === getRowKey(row)}
              row={row}
              rowClassName={rowClassName}
            />
          ))
        )}
      </TableBody>
    </Table>
  )

  return (
    <div className="rounded-lg border border-border bg-card">
      {isSortable ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={(event) => {
            setActiveRow(rows.find((row) => getRowKey(row) === String(event.active.id)) ?? null)
          }}
          onDragCancel={() => setActiveRow(null)}
          onDragEnd={handleDragEnd}
        >
          {table}
          <DragOverlay>
            {activeRow ? <ManagementTableDragOverlay columns={columns} row={activeRow} /> : null}
          </DragOverlay>
        </DndContext>
      ) : (
        table
      )}
    </div>
  )
}

function getGroupForRow<Row>(
  groups: Array<ManagementTableGroup<Row>>,
  getRowKey: (row: Row) => string,
  rowKey: string
) {
  return groups.find((group) => group.rows.some((row) => getRowKey(row) === rowKey))
}

function moveRowToTargetGroup<Row>({
  activeRow,
  getRowKey,
  sourceGroup,
  targetGroup,
  overRow
}: {
  activeRow: Row
  getRowKey: (row: Row) => string
  sourceGroup: ManagementTableGroup<Row>
  targetGroup: ManagementTableGroup<Row>
  overRow: Row
}) {
  const activeKey = getRowKey(activeRow)
  const overKey = getRowKey(overRow)

  if (sourceGroup.key === targetGroup.key) {
    const oldIndex = targetGroup.rows.findIndex((row) => getRowKey(row) === activeKey)
    const newIndex = targetGroup.rows.findIndex((row) => getRowKey(row) === overKey)

    return oldIndex === -1 || newIndex === -1
      ? targetGroup.rows
      : arrayMove(targetGroup.rows, oldIndex, newIndex)
  }

  const nextRows = targetGroup.rows.filter((row) => getRowKey(row) !== activeKey)
  const newIndex = nextRows.findIndex((row) => getRowKey(row) === overKey)

  if (newIndex === -1) return [...nextRows, activeRow]

  return [
    ...nextRows.slice(0, newIndex),
    activeRow,
    ...nextRows.slice(newIndex)
  ]
}

function SortableGroupedManagementTable<Row>({
  columns,
  getRowKey,
  groups,
  rowClassName,
  selectedRowKey,
  sortable
}: {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  groups: Array<ManagementTableGroup<Row>>
  rowClassName?: (row: Row) => string | undefined
  selectedRowKey?: string | null
  sortable: NonNullable<ManagementTableProps<Row>['sortable']>
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )
  const [activeRow, setActiveRow] = useState<Row | null>(null)

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveRow(null)

    if (!over || active.id === over.id) {
      return
    }

    const sourceGroup = getGroupForRow(groups, getRowKey, String(active.id))
    const targetGroup = getGroupForRow(groups, getRowKey, String(over.id))
    const activeRow = sourceGroup?.rows.find((row) => getRowKey(row) === String(active.id))
    const overRow = targetGroup?.rows.find((row) => getRowKey(row) === String(over.id))

    if (!sourceGroup || !targetGroup || !activeRow || !overRow) {
      return
    }

    sortable.onReorder(
      moveRowToTargetGroup({
        activeRow,
        getRowKey,
        sourceGroup,
        targetGroup,
        overRow
      }),
      {
        activeRow,
        overRow,
        sourceGroupKey: sourceGroup.key,
        targetGroupKey: targetGroup.key
      }
    )
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(event) => {
        const sourceGroup = getGroupForRow(groups, getRowKey, String(event.active.id))
        setActiveRow(
          sourceGroup?.rows.find((row) => getRowKey(row) === String(event.active.id)) ?? null
        )
      }}
      onDragCancel={() => setActiveRow(null)}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col gap-6">
        {groups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <section
              key={group.key}
              className="flex flex-col gap-3"
              aria-labelledby={`management-table-group-${group.key}`}
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 id={`management-table-group-${group.key}`} className="m-0 text-lg font-semibold">
                  {group.title}
                </h2>
                {group.description ? (
                  <span className="text-sm text-muted-foreground">{group.description}</span>
                ) : null}
              </div>
              <div className="rounded-lg border border-border bg-card">
                <Table>
                  <ManagementTableHeader columns={columns} isSortable />
                  <TableBody>
                    <SortableContext
                      items={group.rows.map(getRowKey)}
                      strategy={verticalListSortingStrategy}
                    >
                      {group.rows.map((row) => (
                        <SortableManagementTableRow
                          key={getRowKey(row)}
                          columns={columns}
                          getRowKey={getRowKey}
                          isDisabled={sortable.disabled ?? false}
                          isSelected={selectedRowKey === getRowKey(row)}
                          label={sortable.label(row)}
                          row={row}
                          rowClassName={rowClassName}
                        />
                      ))}
                    </SortableContext>
                  </TableBody>
                </Table>
              </div>
            </section>
          ))}
      </div>
      <DragOverlay>
        {activeRow ? <ManagementTableDragOverlay columns={columns} row={activeRow} /> : null}
      </DragOverlay>
    </DndContext>
  )
}

export function ManagementTable<Row>({
  columns,
  emptyState,
  getRowKey,
  groups,
  rowClassName,
  rows = [],
  selectedRowKey,
  sortable
}: ManagementTableProps<Row>) {
  const renderedGroups = groups ?? [{ key: 'default', title: '', rows }]

  if (renderedGroups.every((group) => group.rows.length === 0)) {
    return <>{emptyState}</>
  }

  if (groups) {
    if (sortable) {
      return (
        <SortableGroupedManagementTable
          columns={columns}
          getRowKey={getRowKey}
          groups={renderedGroups}
          rowClassName={rowClassName}
          selectedRowKey={selectedRowKey}
          sortable={sortable}
        />
      )
    }

    return (
      <div className="flex flex-col gap-6">
        {renderedGroups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <section
              key={group.key}
              className="flex flex-col gap-3"
              aria-labelledby={`management-table-group-${group.key}`}
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 id={`management-table-group-${group.key}`} className="m-0 text-lg font-semibold">
                  {group.title}
                </h2>
                {group.description ? (
                  <span className="text-sm text-muted-foreground">{group.description}</span>
                ) : null}
              </div>
              <ManagementTableFrame
                columns={columns}
                getRowKey={getRowKey}
                rows={group.rows}
                rowClassName={rowClassName}
                selectedRowKey={selectedRowKey}
              />
            </section>
          ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <>{emptyState}</>
  }

  return (
    <ManagementTableFrame
      columns={columns}
      getRowKey={getRowKey}
      rows={rows}
      rowClassName={rowClassName}
      selectedRowKey={selectedRowKey}
      sortable={sortable}
    />
  )
}

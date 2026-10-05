'use client'

import { ManagementRowActions, type ManagementRowAction } from './ManagementRowActions'

import { useMemo, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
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
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import {
  filterManagementRows,
  ManagementTableControls,
  sortManagementRows,
  type ManagementTableSortState
} from './ManagementTableControls'
import { useManagementColumnResize } from './useManagementColumnResize'

export type ManagementTableColumn<Row> = {
  key: string
  header: string
  className?: string
  hideable?: boolean
  render: (row: Row) => ReactNode
  searchValue?: (row: Row) => boolean | Date | null | number | string | undefined
  sortValue?: (row: Row) => boolean | Date | null | number | string | undefined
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
  rowActions?: (row: Row) => ManagementRowAction[]
  rowActionsLabel?: (row: Row) => string
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  emptyState: ReactNode
  groups?: Array<ManagementTableGroup<Row>>
  isLoadingRows?: boolean
  loadingRowCount?: number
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
  getColumnStyle,
  isSortable,
  onSort,
  onResetColumnWidth,
  onStartColumnResize,
  sortState
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
  isSortable: boolean
  onSort?: (column: ManagementTableColumn<Row>) => void
  onResetColumnWidth: (columnKey: string) => void
  onStartColumnResize: (column: ManagementTableColumn<Row>, event: PointerEvent<HTMLElement>) => void
  sortState?: ManagementTableSortState
}) {
  return (
    <TableHeader className="[&_tr]:border-border [&_tr]:bg-[var(--card-bg-strong)]">
      <TableRow className="hover:bg-transparent">
        {isSortable ? <TableHead className="w-10" /> : null}
        {columns.map((column) => {
          const isSorted = sortState?.columnKey === column.key
          const SortIcon = isSorted
            ? sortState.direction === 'asc'
              ? ArrowUp
              : ArrowDown
            : ArrowUpDown

          return (
            <TableHead
              key={column.key}
              style={getColumnStyle(column.key)}
              className={cn(
                'relative h-10 px-3 text-[0.7rem] font-extrabold text-[var(--muted)]',
                column.className
              )}
            >
              {column.sortValue && onSort ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-1 h-8 rounded-[10px] border border-border bg-[var(--card-bg)] px-2 text-[0.7rem] font-extrabold uppercase tracking-[0.08em] text-[var(--text)] shadow-none hover:border-[rgb(var(--accent-rgb)/0.34)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] data-[state=active]:border-[rgb(var(--accent-rgb)/0.34)] data-[state=active]:bg-[var(--accent-soft)] data-[state=active]:text-[var(--accent)]"
                  data-state={isSorted ? 'active' : undefined}
                  onClick={() => onSort(column)}
                >
                  {column.header}
                  <SortIcon
                    className={cn('size-3.5', isSorted ? 'text-[var(--accent)]' : 'text-[var(--muted)]')}
                    aria-hidden="true"
                  />
                </Button>
              ) : (
                <span className="uppercase">{column.header}</span>
              )}
              {column.header ? (
                <button
                  type="button"
                  className="absolute inset-y-1 right-0 w-2 cursor-col-resize rounded-full border-0 bg-transparent p-0 outline-none transition-colors hover:bg-[rgb(var(--accent-rgb)/0.22)] focus-visible:bg-[rgb(var(--accent-rgb)/0.28)] focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Resize ${column.header} column`}
                  title="Drag to resize. Double click to reset."
                  onDoubleClick={() => onResetColumnWidth(column.key)}
                  onPointerDown={(event) => onStartColumnResize(column, event)}
                />
              ) : null}
            </TableHead>
          )
        })}
      </TableRow>
    </TableHeader>
  )
}

function ManagementTableCells<Row>({
  columns,
  getColumnStyle,
  row
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
  row: Row
}) {
  return (
    <>
      {columns.map((column) => (
        <TableCell key={column.key} style={getColumnStyle(column.key)} className={column.className}>
          {column.render(row)}
        </TableCell>
      ))}
    </>
  )
}

function SortableManagementTableRow<Row>({
  columns,
  getColumnStyle,
  getRowKey,
  isDisabled,
  isSelected,
  label,
  row,
  rowClassName
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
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
      <ManagementTableCells columns={columns} getColumnStyle={getColumnStyle} row={row} />
    </TableRow>
  )
}

function ManagementTableRow<Row>({
  columns,
  getColumnStyle,
  getRowKey,
  isSelected,
  row,
  rowClassName
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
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
      <ManagementTableCells columns={columns} getColumnStyle={getColumnStyle} row={row} />
    </TableRow>
  )
}

function ManagementTableDragOverlay<Row>({
  columns,
  getColumnStyle,
  row
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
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
            <ManagementTableCells columns={columns} getColumnStyle={getColumnStyle} row={row} />
          </TableRow>
        </TableBody>
      </Table>
    </div>
  )
}

function ManagementTableFrame<Row>({
  columns,
  getRowKey,
  getColumnStyle,
  onSort,
  onResetColumnWidth,
  rows,
  rowClassName,
  selectedRowKey,
  isLoadingRows,
  loadingRowCount = 5,
  sortState,
  onStartColumnResize,
  sortable
}: {
  columns: Array<ManagementTableColumn<Row>>
  getRowKey: (row: Row) => string
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
  onSort?: (column: ManagementTableColumn<Row>) => void
  onResetColumnWidth: (columnKey: string) => void
  onStartColumnResize: (column: ManagementTableColumn<Row>, event: PointerEvent<HTMLElement>) => void
  rows: Row[]
  rowClassName?: (row: Row) => string | undefined
  selectedRowKey?: string | null
  isLoadingRows?: boolean
  loadingRowCount?: number
  sortState?: ManagementTableSortState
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
      <ManagementTableHeader
        columns={columns}
        getColumnStyle={getColumnStyle}
        isSortable={isSortable}
        onSort={onSort}
        onResetColumnWidth={onResetColumnWidth}
        onStartColumnResize={onStartColumnResize}
        sortState={sortState}
      />
      <TableBody>
        {isLoadingRows ? (
          Array.from({ length: loadingRowCount }).map((_, rowIndex) => (
            <TableRow key={`loading-${rowIndex}`} className="hover:bg-transparent">
              {isSortable ? (
                <TableCell className="w-10">
                  <Skeleton className="h-8 w-8 rounded-md" />
                </TableCell>
              ) : null}
              {columns.map((column) => (
                <TableCell key={column.key} className={column.className}>
                  <Skeleton className="h-5 w-full max-w-[220px]" />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : isSortable ? (
          <SortableContext items={rows.map(getRowKey)} strategy={verticalListSortingStrategy}>
            {rows.map((row) => (
              <SortableManagementTableRow
                key={getRowKey(row)}
                columns={columns}
                getColumnStyle={getColumnStyle}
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
              getColumnStyle={getColumnStyle}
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
    <div className="overflow-hidden rounded-[12px] bg-[var(--card-bg)] shadow-[0_10px_24px_rgb(var(--shadow-rgb)/0.06)]">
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
            {activeRow ? (
              <ManagementTableDragOverlay columns={columns} getColumnStyle={getColumnStyle} row={activeRow} />
            ) : null}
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
  getColumnStyle,
  getRowKey,
  groups,
  onSort,
  onResetColumnWidth,
  rowClassName,
  selectedRowKey,
  sortState,
  onStartColumnResize,
  sortable
}: {
  columns: Array<ManagementTableColumn<Row>>
  getColumnStyle: (columnKey: string) => CSSProperties | undefined
  getRowKey: (row: Row) => string
  groups: Array<ManagementTableGroup<Row>>
  onSort?: (column: ManagementTableColumn<Row>) => void
  onResetColumnWidth: (columnKey: string) => void
  rowClassName?: (row: Row) => string | undefined
  selectedRowKey?: string | null
  sortState?: ManagementTableSortState
  onStartColumnResize: (column: ManagementTableColumn<Row>, event: PointerEvent<HTMLElement>) => void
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
              <div className="overflow-hidden rounded-[12px] bg-[var(--card-bg)] shadow-[0_10px_24px_rgb(var(--shadow-rgb)/0.06)]">
                <Table>
                  <ManagementTableHeader
                    columns={columns}
                    getColumnStyle={getColumnStyle}
                    isSortable
                    onSort={onSort}
                    onResetColumnWidth={onResetColumnWidth}
                    onStartColumnResize={onStartColumnResize}
                    sortState={sortState}
                  />
                  <TableBody>
                    <SortableContext
                      items={group.rows.map(getRowKey)}
                      strategy={verticalListSortingStrategy}
                    >
                      {group.rows.map((row) => (
                        <SortableManagementTableRow
                          key={getRowKey(row)}
                          columns={columns}
                          getColumnStyle={getColumnStyle}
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
        {activeRow ? (
          <ManagementTableDragOverlay columns={columns} getColumnStyle={getColumnStyle} row={activeRow} />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

export function ManagementTable<Row>({
  columns: suppliedColumns,
  rowActions,
  rowActionsLabel,
  emptyState,
  getRowKey,
  groups,
  isLoadingRows = false,
  loadingRowCount,
  rowClassName,
  rows = [],
  selectedRowKey,
  sortable
}: ManagementTableProps<Row>) {
  const columns = useMemo(() => rowActions ? [...suppliedColumns, {
    key: '__row_actions', header: '', hideable: false, className: 'w-12 text-right',
    render: (row: Row) => <ManagementRowActions label={rowActionsLabel?.(row) ?? `Actions for ${getRowKey(row)}`} actions={rowActions(row)} />
  }] : suppliedColumns, [suppliedColumns, rowActions, rowActionsLabel, getRowKey])
  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => new Set(columns.map((column) => column.key)))
  const [searchQuery, setSearchQuery] = useState('')
  const [sortState, setSortState] = useState<ManagementTableSortState>(null)
  const visibleColumns = useMemo(
    () => columns.filter((column) => column.hideable === false || visibleColumnKeys.has(column.key)),
    [columns, visibleColumnKeys]
  )
  const filteredRows = useMemo(
    () => filterManagementRows(rows, columns, searchQuery),
    [columns, rows, searchQuery]
  )
  const sortedRows = useMemo(() => sortManagementRows(filteredRows, columns, sortState), [columns, filteredRows, sortState])
  const renderedGroups = useMemo(
    () =>
      groups
        ? groups.map((group) => ({
          ...group,
          rows: sortManagementRows(
            filterManagementRows(group.rows, columns, searchQuery),
            columns,
            sortState
          )
        }))
        : [{ key: 'default', title: '', rows: sortedRows }],
    [columns, groups, searchQuery, sortState, sortedRows]
  )
  const {
    getColumnStyle,
    resetColumnWidth,
    startResize
  } = useManagementColumnResize(visibleColumns)

  function toggleColumn(columnKey: string) {
    setVisibleColumnKeys((current) => {
      const next = new Set(current)

      if (next.has(columnKey)) {
        next.delete(columnKey)
      } else {
        next.add(columnKey)
      }

      return next
    })
  }

  function toggleSort(column: ManagementTableColumn<Row>) {
    if (!column.sortValue) return

    setSortState((current) => {
      if (current?.columnKey !== column.key) {
        return { columnKey: column.key, direction: 'asc' }
      }

      if (current.direction === 'asc') {
        return { columnKey: column.key, direction: 'desc' }
      }

      return null
    })
  }

  if (!isLoadingRows && renderedGroups.every((group) => group.rows.length === 0)) {
    return <>{emptyState}</>
  }

  const controls = (
    <ManagementTableControls
      columns={columns}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      visibleColumnKeys={visibleColumnKeys}
      onToggleColumn={toggleColumn}
    />
  )

  if (groups) {
    if (sortable) {
      return (
        <div className="flex flex-col gap-3">
          {controls}
          <SortableGroupedManagementTable
            columns={visibleColumns}
            getColumnStyle={getColumnStyle}
            getRowKey={getRowKey}
            groups={renderedGroups}
            onSort={toggleSort}
            onResetColumnWidth={resetColumnWidth}
            rowClassName={rowClassName}
            selectedRowKey={selectedRowKey}
            sortState={sortState}
            onStartColumnResize={startResize}
            sortable={sortable}
          />
        </div>
      )
    }

    return (
      <div className="flex flex-col gap-6">
        {controls}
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
                columns={visibleColumns}
                getRowKey={getRowKey}
                getColumnStyle={getColumnStyle}
                onSort={toggleSort}
                onResetColumnWidth={resetColumnWidth}
                rows={group.rows}
                rowClassName={rowClassName}
                selectedRowKey={selectedRowKey}
                isLoadingRows={isLoadingRows}
                loadingRowCount={loadingRowCount}
                sortState={sortState}
                onStartColumnResize={startResize}
              />
            </section>
          ))}
      </div>
    )
  }

  if (!isLoadingRows && rows.length === 0) {
    return <>{emptyState}</>
  }

  return (
    <div className="flex flex-col gap-3">
      {controls}
      <ManagementTableFrame
        columns={visibleColumns}
        getRowKey={getRowKey}
        getColumnStyle={getColumnStyle}
        onSort={toggleSort}
        onResetColumnWidth={resetColumnWidth}
        rows={sortedRows}
        rowClassName={rowClassName}
        selectedRowKey={selectedRowKey}
        isLoadingRows={isLoadingRows}
        loadingRowCount={loadingRowCount}
        sortState={sortState}
        onStartColumnResize={startResize}
        sortable={sortable}
      />
    </div>
  )
}

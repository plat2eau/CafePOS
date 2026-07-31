'use client'

import { Check, Columns3, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import type { ManagementTableColumn } from './ManagementTable'

export type ManagementTableSortState = {
  columnKey: string
  direction: 'asc' | 'desc'
} | null

export function normalizeSortValue(
  value: boolean | Date | null | number | string | undefined
) {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'string') return value.toLocaleLowerCase()
  return value ?? ''
}

export function sortManagementRows<Row>(
  rows: Row[],
  columns: Array<ManagementTableColumn<Row>>,
  sortState: ManagementTableSortState
) {
  if (!sortState) return rows

  const column = columns.find((item) => item.key === sortState.columnKey)

  if (!column?.sortValue) return rows

  return [...rows].sort((left, right) => {
    const leftValue = normalizeSortValue(column.sortValue!(left))
    const rightValue = normalizeSortValue(column.sortValue!(right))
    const result =
      typeof leftValue === 'number' && typeof rightValue === 'number'
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue), undefined, {
            numeric: true,
            sensitivity: 'base'
          })

    return sortState.direction === 'asc' ? result : -result
  })
}

export function filterManagementRows<Row>(
  rows: Row[],
  columns: Array<ManagementTableColumn<Row>>,
  searchQuery: string
) {
  const query = searchQuery.trim().toLocaleLowerCase()

  if (!query) return rows

  return rows.filter((row) =>
    columns.some((column) => {
      const rawValue = column.searchValue?.(row) ?? column.sortValue?.(row)
      const value = rawValue instanceof Date ? rawValue.toISOString() : String(rawValue ?? '')

      return value.toLocaleLowerCase().includes(query)
    })
  )
}

export function ManagementTableControls<Row>({
  columns,
  onSearchChange,
  onToggleColumn,
  searchQuery,
  visibleColumnKeys
}: {
  columns: Array<ManagementTableColumn<Row>>
  onSearchChange: (value: string) => void
  onToggleColumn: (columnKey: string) => void
  searchQuery: string
  visibleColumnKeys: Set<string>
}) {
  const hideableColumns = columns.filter((column) => column.hideable !== false && column.header)
  const hasSearchableColumns = columns.some((column) => column.searchValue || column.sortValue)

  if (hideableColumns.length === 0 && !hasSearchableColumns) {
    return null
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {hasSearchableColumns ? (
        <label className="relative flex min-w-0 flex-1 items-center">
          <span className="sr-only">Search table</span>
          <Search className="pointer-events-none absolute left-3 size-4 text-[var(--accent)]" aria-hidden="true" />
          <Input
            type="search"
            value={searchQuery}
            className="h-10 rounded-[10px] border-border bg-[var(--card-bg)] pl-9 font-medium text-[var(--text)] shadow-none placeholder:text-[var(--muted)] focus-visible:ring-[rgb(var(--accent-rgb)/0.24)]"
            placeholder="Search table"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
      ) : <span />}
      {hideableColumns.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10 rounded-[10px] border-border bg-[var(--card-bg)] px-3 text-[var(--text)] shadow-none hover:border-[rgb(var(--accent-rgb)/0.34)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <Columns3 className="size-4" aria-hidden="true" />
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="border border-[rgb(var(--accent-rgb)/0.18)] bg-[var(--admin-menu-bg,var(--panel-strong))] p-1 shadow-[0_22px_56px_rgb(var(--shadow-rgb)/0.18)]"
          >
            <DropdownMenuLabel className="text-xs font-extrabold uppercase tracking-[0.06em] text-[var(--muted)]">
              Visible columns
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {hideableColumns.map((column) => {
              const isVisible = visibleColumnKeys.has(column.key)
              const visibleCount = hideableColumns.filter((item) => visibleColumnKeys.has(item.key)).length

              return (
              <DropdownMenuItem
                key={column.key}
                className="rounded-[10px] font-semibold text-[var(--text)] data-[highlighted]:bg-[var(--accent-soft)] data-[highlighted]:text-[var(--accent)]"
                disabled={isVisible && visibleCount === 1}
                  onSelect={(event) => {
                    event.preventDefault()
                    onToggleColumn(column.key)
                  }}
                >
                  <span className="flex size-4 items-center justify-center">
                    {isVisible ? <Check className="size-4" aria-hidden="true" /> : null}
                  </span>
                  {column.header}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}

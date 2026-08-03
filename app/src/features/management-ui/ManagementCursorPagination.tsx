'use client'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

type ManagementCursorPaginationProps = {
  hasMore: boolean
  isLoading?: boolean
  loadedCount: number
  pageSize: number
  onLoadMore: () => void
  onPageSizeChange: (pageSize: number) => void
}

export function ManagementCursorPagination({
  hasMore,
  isLoading = false,
  loadedCount,
  onLoadMore,
  onPageSizeChange,
  pageSize
}: ManagementCursorPaginationProps) {
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-[var(--card-bg)] p-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 text-sm font-semibold text-muted-foreground">
        Showing {loadedCount} recent {loadedCount === 1 ? 'record' : 'records'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
          disabled={isLoading}
        >
          <SelectTrigger className="h-10 w-[112px]" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option} rows
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="secondary" size="sm" disabled={!hasMore || isLoading} onClick={onLoadMore}>
          {isLoading ? 'Loading...' : hasMore ? 'Load more' : 'No more records'}
        </Button>
      </div>
    </div>
  )
}

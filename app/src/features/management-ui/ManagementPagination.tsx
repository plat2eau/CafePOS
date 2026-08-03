'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { AdminPagePagination } from '@/lib/admin-data'

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

type ManagementPaginationProps = {
  isLoading?: boolean
  onPageChange?: (input: { page: number; pageSize: number }) => void
  pagination: AdminPagePagination
}

export function ManagementPagination({
  isLoading = false,
  onPageChange,
  pagination
}: ManagementPaginationProps) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const firstItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1
  const lastItem = Math.min(pagination.total, pagination.page * pagination.pageSize)

  function hrefFor(page: number, pageSize = pagination.pageSize) {
    const params = new URLSearchParams(searchParams)

    params.set('page', String(page))
    params.set('pageSize', String(pageSize))

    return `${pathname}?${params.toString()}`
  }

  function changePageSize(value: string) {
    navigateToPage(1, Number(value))
  }

  function navigateToPage(page: number, pageSize = pagination.pageSize) {
    if (onPageChange) {
      onPageChange({ page, pageSize })
      return
    }

    router.push(hrefFor(page, pageSize))
  }

  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-[var(--card-bg)] p-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 text-sm font-semibold text-muted-foreground">
        Showing {firstItem}-{lastItem} of {pagination.total}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={String(pagination.pageSize)} onValueChange={changePageSize} disabled={isLoading}>
          <SelectTrigger className="h-10 w-[112px]" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((pageSize) => (
              <SelectItem key={pageSize} value={String(pageSize)}>
                {pageSize} rows
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isLoading || pagination.page <= 1}
          asChild={!onPageChange && pagination.page > 1}
          onClick={onPageChange && pagination.page > 1 ? () => navigateToPage(pagination.page - 1) : undefined}
        >
          {!onPageChange && pagination.page > 1 ? <Link href={hrefFor(pagination.page - 1)}>Previous</Link> : <span>Previous</span>}
        </Button>
        <span className="text-sm font-semibold text-muted-foreground">
          Page {pagination.page} of {pagination.pageCount}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isLoading || pagination.page >= pagination.pageCount}
          asChild={!onPageChange && pagination.page < pagination.pageCount}
          onClick={onPageChange && pagination.page < pagination.pageCount ? () => navigateToPage(pagination.page + 1) : undefined}
        >
          {!onPageChange && pagination.page < pagination.pageCount ? <Link href={hrefFor(pagination.page + 1)}>Next</Link> : <span>Next</span>}
        </Button>
      </div>
    </div>
  )
}

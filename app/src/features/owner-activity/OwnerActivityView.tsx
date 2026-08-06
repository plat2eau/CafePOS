'use client'

import { useState } from 'react'
import {
  ManagementCursorPagination,
  ManagementEmptyState,
  ManagementTable
} from '@/features/management-ui'
import { apiFetch } from '@/lib/api-client'
import type { OwnerActivityEvent, OwnerActivityPage } from './types'

type OwnerActivityViewProps = {
  events: OwnerActivityEvent[]
  initialPageSize: number
  nextCursor: string | null
}

function formatActivityTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value))
}

function actorLabel(event: OwnerActivityEvent) {
  return event.actorDisplayName || event.actorEmail || event.actorType
}

export function OwnerActivityView({
  events: initialEvents,
  initialPageSize,
  nextCursor: initialNextCursor
}: OwnerActivityViewProps) {
  const [events, setEvents] = useState(initialEvents)
  const [nextCursor, setNextCursor] = useState(initialNextCursor)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [isLoadingPage, setIsLoadingPage] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  async function loadMore() {
    if (!nextCursor) return

    setIsLoadingMore(true)
    setLoadError(null)

    const result = await apiFetch<OwnerActivityPage>(
      `/api/admin/owner/activity?cursor=${encodeURIComponent(nextCursor)}&limit=${pageSize}`,
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load more activity.'
    )

    setIsLoadingMore(false)

    if (!result.ok) {
      setLoadError(result.message)
      return
    }

    setEvents((current) => [...current, ...result.data.events])
    setNextCursor(result.data.nextCursor)
  }

  async function changePageSize(nextPageSize: number) {
    const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)

    params.set('pageSize', String(nextPageSize))
    setPageSize(nextPageSize)
    setIsLoadingPage(true)
    setLoadError(null)

    const result = await apiFetch<OwnerActivityPage>(
      `/api/admin/owner/activity?limit=${nextPageSize}`,
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load activity.'
    )

    setIsLoadingPage(false)

    if (!result.ok) {
      setLoadError(result.message)
      return
    }

    setEvents(result.data.events)
    setNextCursor(result.data.nextCursor)

    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `${window.location.pathname}?${params.toString()}`)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ManagementTable
        isLoadingRows={isLoadingPage}
        loadingRowCount={Math.min(pageSize, 10)}
        rows={events}
        getRowKey={(event) => event.id}
        emptyState={
          <ManagementEmptyState
            title="No activity yet"
            description="Sensitive owner, staff, menu, order, and billing changes will appear here once they happen."
          />
        }
        columns={[
          {
            key: 'time',
            header: 'Time',
            className: 'w-[128px] whitespace-nowrap',
            render: (event) => formatActivityTimestamp(event.createdAt),
            searchValue: (event) => formatActivityTimestamp(event.createdAt),
            sortValue: (event) => new Date(event.createdAt)
          },
          {
            key: 'actor',
            header: 'Actor',
            className: 'w-[190px] max-w-[190px] whitespace-normal break-words',
            render: (event) => actorLabel(event),
            searchValue: (event) => actorLabel(event),
            sortValue: (event) => actorLabel(event)
          },
          {
            key: 'action',
            header: 'Action',
            className: 'w-[210px] max-w-[210px] whitespace-normal break-words',
            render: (event) => event.action,
            searchValue: (event) => event.action,
            sortValue: (event) => event.action
          },
          {
            key: 'entity',
            header: 'Entity',
            className: 'w-[220px] max-w-[220px] whitespace-normal break-all',
            searchValue: (event) => `${event.entityType} ${event.entityId ?? ''}`,
            sortValue: (event) => `${event.entityType} ${event.entityId ?? ''}`,
            render: (event) => (
              <span>
                {event.entityType}
                {event.entityId ? ` ${event.entityId}` : ''}
              </span>
            )
          },
          {
            key: 'summary',
            header: 'Summary',
            className: 'min-w-[280px] whitespace-normal break-words',
            render: (event) => event.summary,
            searchValue: (event) => event.summary,
            sortValue: (event) => event.summary
          }
        ]}
      />
      {loadError ? <p className="m-0 text-sm font-semibold text-destructive">{loadError}</p> : null}
      <ManagementCursorPagination
        hasMore={Boolean(nextCursor)}
        isLoading={isLoadingMore || isLoadingPage}
        loadedCount={events.length}
        pageSize={pageSize}
        onLoadMore={() => void loadMore()}
        onPageSizeChange={(nextPageSize) => void changePageSize(nextPageSize)}
      />
    </div>
  )
}

'use client'

import { ManagementEmptyState, ManagementTable } from '@/features/management-ui'

export type OwnerActivityEvent = {
  id: string
  action: string
  actorType: 'admin' | 'support' | 'system'
  actorUserId: string | null
  actorDisplayName: string | null
  actorEmail: string | null
  entityType: string
  entityId: string | null
  summary: string
  metadata: Record<string, unknown>
  createdAt: string
}

type OwnerActivityViewProps = {
  events: OwnerActivityEvent[]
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

export function OwnerActivityView({ events }: OwnerActivityViewProps) {
  return (
    <ManagementTable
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
  )
}

import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { OwnerActivityView } from '@/features/owner-activity/OwnerActivityView'
import { getOwnerActivity } from '@/features/owner-activity/server'
import {
  activeCafeCookieName,
  requireAdminAuth
} from '@/lib/admin-auth'
import { cookies } from 'next/headers'

const DEFAULT_PAGE_SIZE = 10;

type AdminOwnerActivityPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

const emptyActivitySearchParams: Record<string, string | string[] | undefined> = {}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function parseActivityPageSize(value: string | string[] | undefined) {
  const parsed = Number(firstParam(value))

  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_PAGE_SIZE
}

export default async function AdminOwnerActivityPage({ searchParams }: AdminOwnerActivityPageProps) {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role !== 'owner') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Activity"
            title="Owner access required"
            description="Only owners can view sensitive cafe activity."
          />
        </section>
      </main>
    )
  }

  const cookieStore = await cookies()
  const activeCafeId = cookieStore.get(activeCafeCookieName)?.value ?? auth.activeCafe.id
  const resolvedSearchParams = await (searchParams ?? Promise.resolve(emptyActivitySearchParams))
  const pageSize = parseActivityPageSize(resolvedSearchParams.pageSize)
  const activity = await getOwnerActivity({ activeCafeId, limit: pageSize })
  const events = activity.ok ? activity.page.events : []

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Business"
          title="Activity"
          description="Review recent owner-visible changes for this cafe."
          statusLabel={`${events.length} recent`}
        />
        {activity.ok ? (
          <OwnerActivityView
            events={events}
            initialPageSize={pageSize}
            nextCursor={activity.page.nextCursor}
          />
        ) : (
          <EmptyStateCard
            eyebrow="Activity"
            title="Activity could not be loaded"
            description={
              activity.status
                ? `${activity.message} Backend responded with ${activity.status}.`
                : activity.message
            }
          />
        )}
      </section>
    </main>
  )
}

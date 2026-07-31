import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { OwnerActivityView, type OwnerActivityEvent } from '@/features/owner-activity/OwnerActivityView'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  requireAdminAuth
} from '@/lib/admin-auth'
import { cookies } from 'next/headers'

type AuditLogsResponse = {
  events: OwnerActivityEvent[]
}

type OwnerActivityResult =
  | {
      ok: true
      events: OwnerActivityEvent[]
    }
  | {
      ok: false
      message: string
      status?: number
    }

async function getOwnerActivity(activeCafeId: string): Promise<OwnerActivityResult> {
  const backendServiceUrl = process.env.BACKEND_SERVICE_URL

  if (!backendServiceUrl) {
    return {
      ok: false,
      message: 'Backend service is not configured.'
    }
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value

  if (!accessToken) {
    return {
      ok: false,
      message: 'Admin session is required.'
    }
  }

  const url = new URL('/admin/audit-logs', backendServiceUrl)
  url.searchParams.set('limit', '100')

  const response = await fetch(url, {
    cache: 'no-store',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'x-cafepos-cafe-id': activeCafeId
    }
  }).catch(() => null)

  if (!response) {
    return {
      ok: false,
      message: 'Owner activity could not reach the backend service.'
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      message: 'Owner activity could not be loaded.',
      status: response.status
    }
  }

  const payload = (await response.json()) as AuditLogsResponse

  return {
    ok: true,
    events: Array.isArray(payload.events) ? payload.events : []
  }
}

export default async function AdminOwnerActivityPage() {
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
  const activity = await getOwnerActivity(activeCafeId)
  const events = activity.ok ? activity.events : []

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
          <OwnerActivityView events={events} />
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

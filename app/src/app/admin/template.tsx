import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
import { EmptyStateCard } from '@/components/AppCards'
import { AdminShell } from '@/features/admin-shell/AdminShell'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { BackendHttpError } from '@/lib/backend/http/client'
import type { AdminOverviewData } from '@/lib/admin-data'
import { redirect } from 'next/navigation'

async function getInitialOverview(activeCafeId: string | null): Promise<AdminOverviewData | null> {
  if (!activeCafeId) {
    return null
  }

  try {
    return await backend.admin.getOverview()
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 401) {
      return null
    }

    throw error
  }
}

export default async function AdminTemplate({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await getAdminAuthContext()
  const activeCafeId = auth?.activeCafe?.id ?? null
  const activeCafe = auth?.activeCafe
    ? {
        id: auth.activeCafe.id,
        name: auth.activeCafe.name,
        planCode: auth.activeCafe.planCode,
        planIsActive: auth.activeCafe.planIsActive,
        planName: auth.activeCafe.planName,
        role: auth.activeCafe.role,
        slug: auth.activeCafe.slug,
        status: auth.activeCafe.status
      }
    : null
  const hasActivePlan = Boolean(activeCafe?.planCode && activeCafe.planIsActive)
  const initialOverview = hasActivePlan ? await getInitialOverview(activeCafeId) : null
  const shellAuth = auth
    ? {
        canSwitchCafe:
          (auth.memberships ?? []).filter((membership) => membership.status === 'active').length >
          1,
        displayName: auth.profile.display_name,
        email: auth.email
      }
    : null

  if (!activeCafeId) {
    return <AdminShell activeCafe={activeCafe} auth={shellAuth}>{children}</AdminShell>
  }

  if (!hasActivePlan) {
    return (
      <AdminShell activeCafe={activeCafe} auth={shellAuth}>
        <main>
          <section className="hero heroShell">
            <EmptyStateCard
              eyebrow="Plan required"
              title="This cafe does not have an active plan"
              description="Contact support to activate a plan before opening this workspace."
              density="default"
            />
          </section>
        </main>
      </AdminShell>
    )
  }

  if (!initialOverview) {
    redirect('/admin/login?error=unauthorized')
  }

  const overview = initialOverview

  return (
    <AdminLiveSyncProvider
      key={activeCafeId}
      cafeId={activeCafeId}
      initialOverview={overview}
    >
      <AdminShell activeCafe={activeCafe} auth={shellAuth} hasLiveSync>
        <AdminGlobalNotifier />
        {children}
      </AdminShell>
    </AdminLiveSyncProvider>
  )
}

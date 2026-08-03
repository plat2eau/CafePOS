import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
import { EmptyStateCard } from '@/components/AppCards'
import { AdminShell } from '@/features/admin-shell/AdminShell'
import { getAdminAuthContext, redirectIfAdminAuthError } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { BackendHttpError } from '@/lib/backend/http/client'
import type { CafeAccount } from '@cafepos/backend-contract'
import type { AdminOverviewData } from '@/lib/admin-data'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

async function getInitialOverview(activeCafeId: string | null): Promise<AdminOverviewData | null> {
  if (!activeCafeId) {
    return null
  }

  try {
    return await backend.admin.getOverview()
  } catch (error) {
    await redirectIfAdminAuthError(error)

    if (error instanceof BackendHttpError) {
      return null
    }

    throw error
  }
}

async function getAccountUsage(activeCafeRole: string | null): Promise<CafeAccount['usage'] | null> {
  if (activeCafeRole !== 'owner') {
    return null
  }

  try {
    const account = await backend.cafeSettings.getAccount()

    return account.usage
  } catch (error) {
    await redirectIfAdminAuthError(error)

    if (error instanceof BackendHttpError) {
      return null
    }

    throw error
  }
}

export default async function AdminTemplate({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const headerStore = await headers()
  const pathname = headerStore.get('x-cafepos-pathname') ?? ''
  const isLoginPage = pathname === '/admin/login' || pathname.startsWith('/admin/login/')
  const isCafeSelectionPage = pathname === '/admin/cafe' || pathname.startsWith('/admin/cafe/')

  if (isLoginPage) {
    return children
  }

  const auth = await getAdminAuthContext()
  const activeCafeId = auth?.activeCafe?.id ?? null
  const activeCafe = auth?.activeCafe
    ? {
        id: auth.activeCafe.id,
        logoUrl: auth.activeCafe.logoUrl ?? null,
        logoLightUrl: auth.activeCafe.logoLightUrl ?? null,
        logoDarkUrl: auth.activeCafe.logoDarkUrl ?? null,
        lightColorScheme: auth.activeCafe.lightColorScheme ?? null,
        darkColorScheme: auth.activeCafe.darkColorScheme ?? null,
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
  const [initialOverview, accountUsage] =
    hasActivePlan && !isCafeSelectionPage
      ? await Promise.all([
          getInitialOverview(activeCafeId),
          getAccountUsage(activeCafe?.role ?? null)
        ])
      : [null, null]
  const shellAuth = auth
    ? {
        canSwitchCafe:
          (auth.memberships ?? []).filter((membership) => membership.status === 'active').length >
          1,
        avatarUrl: auth.profile.avatar_url,
        displayName: auth.profile.display_name,
        email: auth.email
      }
    : null

  if (!activeCafeId || isCafeSelectionPage) {
    return <AdminShell activeCafe={activeCafe} auth={shellAuth} usage={accountUsage}>{children}</AdminShell>
  }

  if (!hasActivePlan) {
    return (
      <AdminShell activeCafe={activeCafe} auth={shellAuth} usage={accountUsage}>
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
      <AdminShell activeCafe={activeCafe} auth={shellAuth} hasLiveSync usage={accountUsage}>
        <AdminGlobalNotifier />
        {children}
      </AdminShell>
    </AdminLiveSyncProvider>
  )
}

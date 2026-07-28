import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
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
  const initialOverview = await getInitialOverview(activeCafeId)
  const activeCafe = auth?.activeCafe
    ? {
        name: auth.activeCafe.name,
        role: auth.activeCafe.role,
        status: auth.activeCafe.status
      }
    : null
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

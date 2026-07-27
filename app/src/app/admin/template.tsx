import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
import AdminTopNavigator from '@/components/AdminTopNavigator'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminTemplate({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await getAdminAuthContext()
  const activeCafeId = auth?.activeCafe?.id ?? null
  const initialOverview = activeCafeId ? await backend.admin.getOverview() : null
  const topNavigator = (
    <AdminTopNavigator
      activeCafe={
        auth?.activeCafe
          ? {
              name: auth.activeCafe.name,
              role: auth.activeCafe.role,
              status: auth.activeCafe.status
            }
          : null
      }
      auth={
        auth
          ? {
              canSwitchCafe:
                (auth.memberships ?? []).filter((membership) => membership.status === 'active')
                  .length > 1,
              displayName: auth.profile.display_name,
              email: auth.email
            }
          : null
      }
    />
  )

  if (!activeCafeId || !initialOverview) {
    return (
      <>
        {topNavigator}
        {children}
      </>
    )
  }

  return (
    <>
      {topNavigator}
      <AdminLiveSyncProvider
        key={activeCafeId}
        cafeId={activeCafeId}
        initialOverview={initialOverview}
      >
        <AdminGlobalNotifier />
        {children}
      </AdminLiveSyncProvider>
    </>
  )
}

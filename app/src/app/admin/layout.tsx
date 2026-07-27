import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
import AdminTopNavigator from '@/components/AdminTopNavigator'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await getAdminAuthContext()
  const initialOverview = auth?.activeCafe ? await backend.admin.getOverview() : null
  const content = (
    <>
      {auth?.activeCafe ? <AdminGlobalNotifier /> : null}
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
      {children}
    </>
  )

  return initialOverview ? (
    <AdminLiveSyncProvider initialOverview={initialOverview}>
      {content}
    </AdminLiveSyncProvider>
  ) : content
}

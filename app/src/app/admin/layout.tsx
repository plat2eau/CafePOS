import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import { AdminLiveSyncProvider } from '@/components/AdminLiveSyncProvider'
import AdminTopNavigator from '@/components/AdminTopNavigator'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await getAdminAuthContext()
  const initialOverview = auth ? await backend.admin.getOverview() : null
  const content = (
    <>
      {auth ? <AdminGlobalNotifier /> : null}
      <AdminTopNavigator
        auth={
          auth
            ? {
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

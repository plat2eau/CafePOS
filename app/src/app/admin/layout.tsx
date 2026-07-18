import AdminGlobalNotifier from '@/components/AdminGlobalNotifier'
import AdminLiveConnection from '@/components/AdminLiveConnection'
import AdminTopNavigator from '@/components/AdminTopNavigator'
import { getAdminAuthContext } from '@/lib/admin-auth'

export default async function AdminLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await getAdminAuthContext()

  return (
    <>
      <AdminLiveConnection />
      <AdminGlobalNotifier />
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
}

import AdminTabsClient from '@/components/AdminTabsClient'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminTabsPage() {
  const [, initialData] = await Promise.all([
    requireAdminAuth(),
    backend.tabs.getTabs()
  ])

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <AdminTabsClient initialData={initialData} />
      </section>
    </main>
  )
}

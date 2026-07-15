import AdminSessionHeartbeat from '@/components/AdminSessionHeartbeat'
import AdminConsole from '@/components/AdminConsole'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminSessionsPage() {
  const [, initialData, menuCategories, menuItems, tables] = await Promise.all([
    requireAdminAuth(),
    backend.admin.getOverview(),
    backend.menu.getCategories(),
    backend.menu.getItems(),
    backend.menu.getTables()
  ])

  return (
    <main>
      <link rel="manifest" href="/manifest.json" />
      <section className="hero heroShell adminSessionsShell">
        <AdminSessionHeartbeat />
        <AdminConsole
          initialData={initialData}
          menuCategories={menuCategories}
          menuItems={menuItems}
          tables={tables}
        />
      </section>
    </main>
  )
}

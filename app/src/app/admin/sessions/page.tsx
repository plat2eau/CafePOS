import AdminConsole from '@/components/AdminConsole'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminSessionsPage() {
  const [, menuCategories, menuItems, tables] = await Promise.all([
    requireAdminAuth(),
    backend.menu.getCategories(),
    backend.menu.getItems(),
    backend.menu.getTables()
  ])

  return (
    <main>
      <link rel="manifest" href="/manifest.json" />
      <section className="hero heroShell adminSessionsShell">
        <AdminConsole
          menuCategories={menuCategories}
          menuItems={menuItems}
          tables={tables}
        />
      </section>
    </main>
  )
}

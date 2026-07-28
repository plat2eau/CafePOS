import AdminConsole from '@/components/AdminConsole'
import { requireActiveAdminCafe } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminTablesPage() {
  const [auth, menuCategories, menuItems, tables] = await Promise.all([
    requireActiveAdminCafe(),
    backend.menu.getCategories(),
    backend.menu.getItems(),
    backend.menu.getTables()
  ])

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <AdminConsole
          activeCafeSlug={auth.activeCafe.slug}
          mode="tables"
          menuCategories={menuCategories}
          menuItems={menuItems}
          tables={tables}
        />
      </section>
    </main>
  )
}

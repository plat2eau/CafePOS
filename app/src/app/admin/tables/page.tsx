import AdminConsole from '@/components/AdminConsole'
import { requireActiveAdminCafe, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminTablesPage() {
  const { auth, settings, menuCategories, menuItems, tables } = await withAdminAuthRedirect(
    async () => {
      const auth = await requireActiveAdminCafe()
      const [settings, menuCategories, menuItems, tables] = await Promise.all([
        backend.cafeSettings.getSettings(),
        backend.menu.getCategories(),
        backend.menu.getItems(),
        backend.menu.getTables()
      ])

      return { auth, settings, menuCategories, menuItems, tables }
    }
  )

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <AdminConsole
          activeCafeSlug={auth.activeCafe.slug}
          mode="tables"
          menuCategories={menuCategories}
          menuItems={menuItems}
          receiptSettings={settings}
          tables={tables}
        />
      </section>
    </main>
  )
}

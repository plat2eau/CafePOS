import AdminConsole from '@/components/AdminConsole'
import { requireActiveAdminCafe } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminOrdersPage() {
  const [, settings, menuCategories, menuItems, tables] = await Promise.all([
    requireActiveAdminCafe(),
    backend.cafeSettings.getSettings(),
    backend.menu.getCategories(),
    backend.menu.getItems(),
    backend.menu.getTables()
  ])

  return (
    <main>
      <link rel="manifest" href="/manifest.json" />
      <section className="hero heroShell adminSessionsShell">
        <AdminConsole
          mode="orders"
          businessTimezone={settings.timezone}
          menuCategories={menuCategories}
          menuItems={menuItems}
          receiptSettings={settings}
          tables={tables}
        />
      </section>
    </main>
  )
}

import { PublicMenuShare } from '@/features/public-menu/PublicMenuShare'
import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { MenuItemManagementView } from '@/features/menu-management/MenuItemManagementView'
import { requireActiveAdminCafe, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import {
  createMenuItemAction,
  updateMenuItemAction,
  updateMenuItemAvailabilityAction,
  updateMenuItemOrderAction
} from './actions'

async function getMenuItemsPageData() {
  return withAdminAuthRedirect(async () => {
    const [categories, items] = await Promise.all([
      backend.menu.getManagedCategories(),
      backend.menu.getManagedItems()
    ])

    return { categories, items }
  })
}

export default async function AdminMenuItemsPage() {
  const auth = await requireActiveAdminCafe()

  if (auth.activeCafe.role === 'staff') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Menu"
            title="Owner or admin access required"
            description="This staff account can use daily ordering workflows, but cannot manage menu items."
          />
        </section>
      </main>
    )
  }

  const { categories, items } = await getMenuItemsPageData()

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Menu"
          title="Menu items"
          description="Create, price, sort, search, edit, and toggle availability for menu items."
          statusLabel={`${items.length} items`}
        />
        <PublicMenuShare cafeSlug={auth.activeCafe.slug} />
        <MenuItemManagementView
          cafeId={auth.activeCafe.id}
          categories={categories}
          items={items}
          createAction={createMenuItemAction}
          updateAction={updateMenuItemAction}
          updateAvailabilityAction={updateMenuItemAvailabilityAction}
          updateOrderAction={updateMenuItemOrderAction}
        />
      </section>
    </main>
  )
}

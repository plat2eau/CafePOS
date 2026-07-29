import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { MenuItemManagementView } from '@/features/menu-management/MenuItemManagementView'
import { requireActiveAdminCafe } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { BackendHttpError } from '@/lib/backend/http/client'
import { redirect } from 'next/navigation'
import {
  createMenuItemAction,
  updateMenuItemAction,
  updateMenuItemAvailabilityAction,
  updateMenuItemOrderAction
} from './actions'

async function getMenuItemsPageData() {
  try {
    const [categories, items] = await Promise.all([
      backend.menu.getManagedCategories(),
      backend.menu.getManagedItems()
    ])

    return { categories, items }
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 401) {
      redirect('/admin/login?error=unauthorized')
    }

    throw error
  }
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
        <MenuItemManagementView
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

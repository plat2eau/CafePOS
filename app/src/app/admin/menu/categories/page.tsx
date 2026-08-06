import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { MenuCategoryManagementView } from '@/features/menu-management/MenuCategoryManagementView'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import {
  createMenuCategoryAction,
  updateMenuCategoryAction,
  updateMenuCategoryOrderAction,
  updateMenuCategoryStatusAction
} from './actions'

export default async function AdminMenuCategoriesPage() {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role === 'staff') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Menu"
            title="Owner or admin access required"
            description="This staff account can use daily ordering workflows, but cannot manage menu categories."
          />
        </section>
      </main>
    )
  }

  const categories = await withAdminAuthRedirect(() => backend.menu.getManagedCategories())

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Menu"
          title="Menu categories"
          description="Create, sort, edit, deactivate, and reactivate menu categories for this cafe."
          statusLabel={`${categories.length} categories`}
        />
        <MenuCategoryManagementView
          categories={categories}
          createAction={createMenuCategoryAction}
          updateAction={updateMenuCategoryAction}
          updateOrderAction={updateMenuCategoryOrderAction}
          updateStatusAction={updateMenuCategoryStatusAction}
        />
      </section>
    </main>
  )
}

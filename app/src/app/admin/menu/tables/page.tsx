import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { TableManagementView } from '@/features/table-management/TableManagementView'
import { requireActiveAdminCafe, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import {
  createTableAction,
  updateTableAction,
  updateTableStatusAction
} from './actions'

export default async function AdminMenuTablesPage() {
  const auth = await requireActiveAdminCafe()

  if (auth.activeCafe.role === 'staff') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Tables"
            title="Owner or admin access required"
            description="This staff account can use daily ordering workflows, but cannot manage tables."
          />
        </section>
      </main>
    )
  }

  const tables = await withAdminAuthRedirect(() => backend.menu.getManagedTables())

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Tables"
          title="Table setup"
          description="Create, edit, deactivate, and reactivate guest tables and QR paths."
          statusLabel={`${tables.length} tables`}
        />
        <TableManagementView
          createAction={createTableAction}
          tables={tables}
          updateAction={updateTableAction}
          updateStatusAction={updateTableStatusAction}
        />
      </section>
    </main>
  )
}

import { EmptyStateCard } from '@/components/AppCards'
import { ManagementPageHeader } from '@/features/management-ui'
import { StaffManagementView } from '@/features/staff-management/StaffManagementView'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import {
  createStaffAction,
  updateStaffRoleAction,
  updateStaffStatusAction
} from './actions'

export default async function AdminStaffPage() {
  const auth = await requireAdminAuth()

  const role = auth.activeCafe?.role

  if (role !== 'owner' && role !== 'admin') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Staff"
            title="Owner or admin access required"
            description="This staff account can use daily workflows, but cannot view staff access."
          />
        </section>
      </main>
    )
  }

  const staff = await withAdminAuthRedirect(() => backend.staff.getStaff())

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Staff"
          title="Staff access"
          description="Create staff users, change roles, and deactivate cafe memberships."
          statusLabel={`${staff.length} members`}
        />
        <StaffManagementView
          canManage={role === 'owner'}
          staff={staff}
          createAction={createStaffAction}
          updateRoleAction={updateStaffRoleAction}
          updateStatusAction={updateStaffStatusAction}
        />
      </section>
    </main>
  )
}

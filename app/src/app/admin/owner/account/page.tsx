import { EmptyStateCard } from '@/components/AppCards'
import { CafeAccountPanel } from '@/features/cafe-settings/CafeAccountPanel'
import { CafeReceiptPaymentsForm } from '@/features/cafe-settings/CafeSettingsForm'
import { ManagementPageHeader } from '@/features/management-ui'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { updateCafeSettingsAction } from '../../settings/actions'

export default async function AdminOwnerAccountPage() {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role !== 'owner') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Owner"
            title="Owner access required"
            description="Only owners can view account, plan, receipt, and payment settings."
          />
        </section>
      </main>
    )
  }

  const [account, settings] = await Promise.all([
    backend.cafeSettings.getAccount(),
    backend.cafeSettings.getSettings()
  ])

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Owner"
          title="Account"
          description="Manage owner-only plan, usage, receipt, payment, and tax details."
          statusLabel={account.subscriptionStatus ?? account.cafeStatus}
        />
        <CafeAccountPanel account={account} />
        <CafeReceiptPaymentsForm settings={settings} action={updateCafeSettingsAction} />
      </section>
    </main>
  )
}

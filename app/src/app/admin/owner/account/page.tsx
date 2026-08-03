import { EmptyStateCard } from '@/components/AppCards'
import { AdminProfileSettingsForm } from '@/features/cafe-settings/AdminProfileSettingsForm'
import { CafeAccountPanel } from '@/features/cafe-settings/CafeAccountPanel'
import {
  CafeReceiptPaymentsForm,
  CafeSettingsForm
} from '@/features/cafe-settings/CafeSettingsForm'
import { ManagementPageHeader } from '@/features/management-ui'
import { redirectIfAdminAuthError, requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { BackendHttpError } from '@/lib/backend/http/client'
import { updateAdminPasswordAction, updateAdminProfileAction } from './actions'
import { updateCafeSettingsAction } from '../../settings/actions'

async function loadOwnerAccountData() {
  try {
    const [account, settings] = await Promise.all([
      backend.cafeSettings.getAccount(),
      backend.cafeSettings.getSettings()
    ])

    return {
      account,
      ok: true as const,
      settings
    }
  } catch (error) {
    await redirectIfAdminAuthError(error)

    return {
      message:
        error instanceof BackendHttpError
          ? error.message
          : 'Account details could not be loaded.',
      ok: false as const
    }
  }
}

export default async function AdminOwnerAccountPage() {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role !== 'owner') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Owner"
            title="Owner access required"
            description="Only owners can view plan, cafe, receipt, and payment settings."
          />
        </section>
      </main>
    )
  }

  const data = await loadOwnerAccountData()

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Business"
          title="Settings"
          description="Manage plan, usage, cafe details, receipts, payments, and tax details."
          statusLabel={data.ok ? data.account.subscriptionStatus ?? data.account.cafeStatus : 'Unavailable'}
        />
        {data.ok ? (
          <>
            <AdminProfileSettingsForm
              auth={auth}
              action={updateAdminProfileAction}
              passwordAction={updateAdminPasswordAction}
            />
            <CafeAccountPanel account={data.account} />
            <CafeSettingsForm settings={data.settings} action={updateCafeSettingsAction} />
            <CafeReceiptPaymentsForm settings={data.settings} action={updateCafeSettingsAction} />
          </>
        ) : (
          <EmptyStateCard
            eyebrow="Account"
            title="Account details could not be loaded"
            description={data.message}
          />
        )}
      </section>
    </main>
  )
}

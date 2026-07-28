import { EmptyStateCard } from '@/components/AppCards'
import { CafeSettingsForm } from '@/features/cafe-settings/CafeSettingsForm'
import { ManagementPageHeader } from '@/features/management-ui'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import { updateCafeSettingsAction } from './actions'

export default async function AdminSettingsPage() {
  const auth = await requireAdminAuth()

  if (auth.activeCafe?.role === 'staff') {
    return (
      <main>
        <section className="hero heroShell">
          <EmptyStateCard
            eyebrow="Settings"
            title="Owner or admin access required"
            description="This staff account can view daily operations, but cannot manage cafe settings."
          />
        </section>
      </main>
    )
  }

  const settings = await backend.cafeSettings.getSettings()

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Settings"
          title="Cafe settings"
          description="Manage cafe profile, receipt, payment, tax, timezone, and currency details."
          statusLabel={settings.status}
        />
        <CafeSettingsForm settings={settings} action={updateCafeSettingsAction} />
      </section>
    </main>
  )
}

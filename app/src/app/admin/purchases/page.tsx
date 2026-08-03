import AdminPurchasesClient from '@/components/AdminPurchasesClient'
import { ManagementPageHeader } from '@/features/management-ui'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminPurchasesPage() {
  const initialData = await withAdminAuthRedirect(async () => {
    await requireAdminAuth()
    return backend.purchases.getPurchasesData()
  })

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Purchases"
          title="Purchase ledger"
          description="Record vendor bills, line items, payment status, and expense history."
          statusLabel={`${initialData.purchases.length} purchases`}
        />
        <AdminPurchasesClient initialData={initialData} />
      </section>
    </main>
  )
}

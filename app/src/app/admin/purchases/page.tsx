import AdminPurchasesClient from '@/components/AdminPurchasesClient'
import { ManagementPageHeader } from '@/features/management-ui'
import { parsePurchasePaginationParams, type PurchasePageSearchParams } from '@/features/purchases/pagination'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

type AdminPurchasesPageProps = {
  searchParams?: Promise<PurchasePageSearchParams>
}

export default async function AdminPurchasesPage({ searchParams }: AdminPurchasesPageProps) {
  const paginationInput = parsePurchasePaginationParams(await (searchParams ?? Promise.resolve({})))
  const initialData = await withAdminAuthRedirect(async () => {
    await requireAdminAuth()
    return backend.purchases.getPurchasesData(paginationInput)
  })

  return (
    <main>
      <section className="hero heroShell">
        <ManagementPageHeader
          eyebrow="Purchases"
          title="Purchase ledger"
          description="Record vendor bills, line items, payment status, and expense history."
          statusLabel={`${initialData.pagination.total} purchases`}
        />
        <AdminPurchasesClient initialData={initialData} />
      </section>
    </main>
  )
}

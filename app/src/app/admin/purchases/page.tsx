import AdminPurchasesClient from '@/components/AdminPurchasesClient'
import { requireAdminAuth } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

export default async function AdminPurchasesPage() {
  const [, initialData] = await Promise.all([
    requireAdminAuth(),
    backend.purchases.getPurchasesData()
  ])

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <AdminPurchasesClient initialData={initialData} />
      </section>
    </main>
  )
}

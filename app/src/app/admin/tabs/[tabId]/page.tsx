import { notFound } from 'next/navigation'
import AdminTabsClient from '@/components/AdminTabsClient'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

type AdminTabDetailPageProps = {
  params: Promise<{
    tabId: string
  }>
}

export default async function AdminTabDetailPage({ params }: AdminTabDetailPageProps) {
  const { tabId } = await params
  const initialDetail = await withAdminAuthRedirect(async () => {
    await requireAdminAuth()
    return backend.tabs.getTabDetail(tabId)
  })

  if (!initialDetail) {
    notFound()
  }

  return (
    <main>
      <section className="hero heroShell adminSessionsShell">
        <AdminTabsClient initialDetail={initialDetail} />
      </section>
    </main>
  )
}

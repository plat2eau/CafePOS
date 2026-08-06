import { AdminDashboardView } from '@/features/admin-dashboard/AdminDashboardView'
import { parseSearchTimestamp } from '@/features/admin-dashboard/helpers'
import { requireAdminAuth, withAdminAuthRedirect } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'

type AdminDashboardPageProps = {
  searchParams: Promise<{
    from?: string
    to?: string
    timezone?: string
  }>
}

export default async function AdminDashboardPage({ searchParams }: AdminDashboardPageProps) {
  const params = await searchParams
  const fromTimestamp = parseSearchTimestamp(params.from)
  const toTimestamp = parseSearchTimestamp(params.to)
  const timezone = params.timezone?.trim() || 'Asia/Kolkata'
  const dashboard = await withAdminAuthRedirect(async () => {
    await requireAdminAuth()
    return backend.admin.getDashboard({ fromTimestamp, toTimestamp, timezone })
  })

  return <AdminDashboardView dashboard={dashboard} />
}

import { cookies } from 'next/headers'
import {
  createOrRefreshTableSession,
  createServiceRequestForTable,
  placeOrderForTable
} from '@/app/table/[tableId]/actions'
import { buildTableReceiptPayload } from '@/features/table-page/receipt'
import { TableOrderingPageView } from '@/features/table-page/TableOrderingPageView'
import '@/features/table-page/customer.css'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { backend } from '@/lib/backend'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieName,
  parseTableOrderIdentityCookie
} from '@/lib/table-session'

type TablePageProps = {
  params: Promise<{
    tableId: string
  }>
  searchParams: Promise<{
    placed?: string
    tab?: string
  }>
}

export default async function TablePage({ params, searchParams }: TablePageProps) {
  const { tableId } = await params
  const { placed, tab } = await searchParams
  const cookieStore = await cookies()
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId))?.value
  const orderIdentity = parseTableOrderIdentityCookie(
    cookieStore.get(getTableOrderIdentityCookieName(tableId))?.value
  )
  const adminAuth = await getAdminAuthContext()
  const isAdminPreview = Boolean(adminAuth)
  const orderingData = await backend.tableSessions.getOrderingPageData({
    tableId,
    currentSessionId,
    isAdminPreview
  })
  const { activeSession, accessibleSessionId, orders } = orderingData
  const isCurrentGuestSession = activeSession?.id === currentSessionId
  const activeOrdererName = orderIdentity?.name ?? activeSession?.guest_name ?? ''
  const canAccessOrdering = Boolean(
    orderingData.table?.is_active && (isAdminPreview || (activeSession && isCurrentGuestSession))
  )
  const receiptPayload = buildTableReceiptPayload({
    accessibleSessionId,
    activeOrdererName,
    guestName: activeSession?.guest_name,
    orders,
    receiptSettings: orderingData.receiptSettings,
    tableId
  })

  return (
    <TableOrderingPageView
      {...orderingData}
      activeOrdererName={activeOrdererName}
      adminAuth={adminAuth}
      canAccessOrdering={canAccessOrdering}
      isAdminPreview={isAdminPreview}
      isCurrentGuestSession={isCurrentGuestSession}
      placed={placed}
      receiptPayload={receiptPayload}
      serviceRequestAction={createServiceRequestForTable.bind(null, tableId, null)}
      sessionAction={createOrRefreshTableSession.bind(null, tableId, null)}
      placeOrderAction={placeOrderForTable.bind(null, tableId, null)}
      tab={tab}
      tableId={tableId}
    />
  )
}

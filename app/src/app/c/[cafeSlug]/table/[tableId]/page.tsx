import { notFound } from 'next/navigation'
import { BackendHttpError } from '@/lib/backend/http/client'
import { cookies } from 'next/headers'
import {
  createOrRefreshTableSession,
  createServiceRequestForTable,
  placeOrderForTable
} from '@/features/table-actions/actions'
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

type TenantTablePageProps = {
  params: Promise<{
    cafeSlug: string
    tableId: string
  }>
  searchParams: Promise<{
    placed?: string
    tab?: string
  }>
}

export default async function TenantTablePage({ params, searchParams }: TenantTablePageProps) {
  const { cafeSlug, tableId: code } = await params
  const resolved = await backend.tableSessions.resolveTableCode({ cafeSlug, code }).catch((error: unknown) => {
    if (error instanceof BackendHttpError && error.status === 404) notFound()
    throw error
  })
  const tableId = resolved.table.id
  const { placed, tab } = await searchParams
  const cookieStore = await cookies()
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId, cafeSlug))?.value
  const orderIdentity = parseTableOrderIdentityCookie(
    cookieStore.get(getTableOrderIdentityCookieName(tableId, cafeSlug))?.value
  )
  const adminAuth = await getAdminAuthContext()
  const isAdminPreview = Boolean(adminAuth)
  const orderingData = await backend.tableSessions.getOrderingPageData({
    cafeSlug,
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
      cafeSlug={cafeSlug}
      canAccessOrdering={canAccessOrdering}
      isAdminPreview={isAdminPreview}
      isCurrentGuestSession={isCurrentGuestSession}
      placed={placed}
      receiptPayload={receiptPayload}
      serviceRequestAction={createServiceRequestForTable.bind(null, tableId, cafeSlug)}
      sessionAction={createOrRefreshTableSession.bind(null, tableId, cafeSlug)}
      placeOrderAction={placeOrderForTable.bind(null, tableId, cafeSlug)}
      tab={tab}
      tableId={tableId}
    />
  )
}

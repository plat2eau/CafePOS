import type { Dispatch, SetStateAction } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { fetchAdminTabsData } from '@/lib/admin-api-client'
import { buildReceiptPayloadForOrders } from '@/lib/receipt-print'
import type { ReceiptSettings } from '@/lib/receipt-print'
import type {
  AdminOrder,
  AdminOutCheck,
  AdminOverviewData,
  AdminTabsData
} from '@/lib/admin-data'
import { isBillableOrder, normalizePhone, parsePriceToCents } from './helpers'
import type {
  ClearTargetSnapshot,
  DiscountMode,
  FlashState,
  SettlementTarget
} from './types'
import { useReceiptPrintWorkflow } from './useReceiptPrintWorkflow'

type UseSettlementWorkflowOptions = {
  data: AdminOverviewData
  ordersByTable: Map<string, AdminOrder[]>
  tableLabelById: Map<string, string>
  expandedTableId: string | null
  setExpandedTableId: (tableId: string | null) => void
  refreshOverview: () => Promise<AdminOverviewData | null>
  receiptSettings?: ReceiptSettings | null
  setOverview: Dispatch<SetStateAction<AdminOverviewData>>
  setFlash: (flash: FlashState | null) => void
  onUnauthorized: () => void
}
export function useSettlementWorkflow({
  data,
  ordersByTable,
  tableLabelById,
  expandedTableId,
  setExpandedTableId,
  refreshOverview,
  receiptSettings,
  setOverview,
  setFlash,
  onUnauthorized
}: UseSettlementWorkflowOptions) {
  const [clearTargetTableId, setClearTargetTableId] = useState<string | null>(null)
  const [clearTargetSnapshot, setClearTargetSnapshot] = useState<ClearTargetSnapshot | null>(null)
  const [isClearingTable, setIsClearingTable] = useState(false)
  const [isTableTransferDialogOpen, setIsTableTransferDialogOpen] = useState(false)
  const [tabSearchQuery, setTabSearchQuery] = useState('')
  const [discountMode, setDiscountMode] = useState<DiscountMode>('percentage')
  const [discountPercentage, setDiscountPercentage] = useState('')
  const [pendingReceiptOutCheckId, setPendingReceiptOutCheckId] = useState<string | null>(null)
  const [closeTargetOutCheckId, setCloseTargetOutCheckId] = useState<string | null>(null)
  const [isClosingOutCheck, setIsClosingOutCheck] = useState(false)
  const [tabsData, setTabsData] = useState<AdminTabsData | null>(null)
  const [selectedTabAccountId, setSelectedTabAccountId] = useState('')
  const [isLoadingTabs, setIsLoadingTabs] = useState(false)
  const [isTransferringToTab, setIsTransferringToTab] = useState(false)
  const closeTargetOutCheck =
    data.outChecks.find((outCheck) => outCheck.id === closeTargetOutCheckId) ?? null
  const clearTargetSession =
    data.sessions.find((session) => session.table_id === clearTargetTableId) ?? null
  const clearTargetSnapshotForTable =
    clearTargetSnapshot && clearTargetSnapshot.tableId === clearTargetTableId ? clearTargetSnapshot : null
  const activeClearTarget = clearTargetSession
    ? {
      tableId: clearTargetSession.table_id,
      tableLabel: clearTargetTableId
        ? tableLabelById.get(clearTargetTableId) ?? `Table ${clearTargetTableId}`
        : '',
      sessionId: clearTargetSession.id,
      guestName: clearTargetSession.guest_name,
      guestPhone: clearTargetSession.guest_phone
    }
    : clearTargetSnapshotForTable
  const liveClearTargetOrders = clearTargetTableId ? ordersByTable.get(clearTargetTableId) ?? [] : []
  const clearTargetOrders =
    liveClearTargetOrders.length > 0 ? liveClearTargetOrders : clearTargetSnapshotForTable?.orders ?? []
  const clearTargetTableLabel = clearTargetTableId
    ? activeClearTarget?.tableLabel ?? tableLabelById.get(clearTargetTableId) ?? `Table ${clearTargetTableId}`
    : ''
  const clearTargetDiscountPercentage =
    discountMode === 'percentage' && discountPercentage.trim() !== ''
      ? Number.parseFloat(discountPercentage)
      : null
  const clearTargetDiscountAmountCents =
    discountMode === 'amount' && discountPercentage.trim() !== ''
      ? parsePriceToCents(discountPercentage)
      : null
  const activeSettlementTarget: SettlementTarget | null = activeClearTarget
    ? {
      kind: 'table',
      id: activeClearTarget.tableId,
      label: clearTargetTableLabel,
      guestName: activeClearTarget.guestName,
      guestPhone: activeClearTarget.guestPhone,
      orders: clearTargetOrders
    }
    : closeTargetOutCheck
      ? {
        kind: 'outCheck',
        id: closeTargetOutCheck.id,
        label: `Check ${closeTargetOutCheck.id.slice(0, 8)}`,
        guestName: closeTargetOutCheck.customer_name,
        guestPhone: closeTargetOutCheck.customer_phone,
        orders: closeTargetOutCheck.orders
      }
      : null
  const billableSettlementOrders = activeSettlementTarget?.orders.filter(isBillableOrder) ?? []
  const settlementSubtotalCents = billableSettlementOrders.reduce(
    (sum, order) => sum + order.total_cents,
    0
  )
  const settlementReceiptPayload =
    activeSettlementTarget && billableSettlementOrders.length > 0
      ? buildReceiptPayloadForOrders({
        guestName: activeSettlementTarget.guestName,
        orders: billableSettlementOrders,
        discountPercentage: clearTargetDiscountPercentage,
        discountAmountCents: clearTargetDiscountAmountCents,
        receiptSettings
      })
      : null
  const receiptPrint = useReceiptPrintWorkflow({
    receiptPayload: settlementReceiptPayload,
    settlementTarget: activeSettlementTarget,
    setFlash,
    onUnauthorized
  })
  const { resetReceiptPrint } = receiptPrint
  const normalizedTabSearchQuery = tabSearchQuery.trim().toLowerCase()
  const normalizedClearTargetPhone = normalizePhone(activeSettlementTarget?.guestPhone ?? '')
  const tabTransferAmountCents = settlementSubtotalCents
  const sortedTabs = useMemo(() => {
    const tabs = tabsData?.tabs ?? []

    return [...tabs].sort((left, right) => {
      const leftMatchesPhone = normalizedClearTargetPhone && left.phone === normalizedClearTargetPhone
      const rightMatchesPhone = normalizedClearTargetPhone && right.phone === normalizedClearTargetPhone

      if (leftMatchesPhone !== rightMatchesPhone) {
        return leftMatchesPhone ? -1 : 1
      }

      if (right.due_cents !== left.due_cents) {
        return right.due_cents - left.due_cents
      }

      return left.name.localeCompare(right.name)
    })
  }, [normalizedClearTargetPhone, tabsData])
  const filteredTabs = useMemo(() => {
    if (!normalizedTabSearchQuery) {
      return sortedTabs
    }

    return sortedTabs.filter((tab) =>
      `${tab.name} ${tab.phone}`.toLowerCase().includes(normalizedTabSearchQuery)
    )
  }, [normalizedTabSearchQuery, sortedTabs])
  const selectedTabAccount = (tabsData?.tabs ?? []).find((tab) => tab.id === selectedTabAccountId) ?? null

  useEffect(() => {
    const shouldLoadTabs = Boolean(clearTargetTableId || closeTargetOutCheckId)

    if (!shouldLoadTabs || tabsData) {
      return
    }

    let cancelled = false
    const activeClearSession = clearTargetTableId
      ? data.sessions.find((session) => session.table_id === clearTargetTableId)
      : null
    const activeOutCheck = closeTargetOutCheckId
      ? data.outChecks.find((outCheck) => outCheck.id === closeTargetOutCheckId)
      : null
    const activeClearPhone = normalizePhone(activeClearSession?.guest_phone ?? activeOutCheck?.customer_phone ?? '')
    setIsLoadingTabs(true)

    async function loadTabs() {
      const nextTabsData = await fetchAdminTabsData()

      if (cancelled) {
        return
      }

      if (nextTabsData) {
        setTabsData(nextTabsData)
        setSelectedTabAccountId((current) => {
          if (current && nextTabsData.tabs.some((tab) => tab.id === current)) {
            return current
          }

          const matchingPhoneTab = activeClearPhone
            ? nextTabsData.tabs.find((tab) => tab.phone === activeClearPhone)
            : null

          return matchingPhoneTab?.id || nextTabsData.tabs[0]?.id || ''
        })
      }

      setIsLoadingTabs(false)
    }

    void loadTabs()

    return () => {
      cancelled = true
    }
  }, [clearTargetTableId, closeTargetOutCheckId, data.outChecks, data.sessions, tabsData])

  useEffect(() => {
    if (!clearTargetTableId && !closeTargetOutCheckId) {
      return
    }

    resetReceiptPrint()
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
  }, [clearTargetTableId, closeTargetOutCheckId, clearTargetSnapshot, data.outChecks, resetReceiptPrint])

  useEffect(() => {
    if (
      clearTargetTableId &&
      !clearTargetSnapshot &&
      !data.sessions.some((session) => session.table_id === clearTargetTableId)
    ) {
      setClearTargetTableId(null)
      setDiscountPercentage('')
      setDiscountMode('percentage')
    }
  }, [clearTargetTableId, clearTargetSnapshot, data.sessions])

  useEffect(() => {
    if ((!clearTargetTableId && !closeTargetOutCheckId) || sortedTabs.length === 0) {
      return
    }

    setSelectedTabAccountId((current) =>
      sortedTabs.some((tab) => tab.id === current) ? current : sortedTabs[0]?.id ?? ''
    )
  }, [clearTargetTableId, closeTargetOutCheckId, sortedTabs])

  function requestClearTable(
    tableId: string,
    tableLabel: string,
    session: AdminOverviewData['sessions'][number],
    orders: AdminOrder[]
  ) {
    setDiscountPercentage('')
    setDiscountMode('percentage')
    setClearTargetSnapshot({
      tableId,
      tableLabel,
      sessionId: session.id,
      guestName: session.guest_name,
      guestPhone: session.guest_phone,
      orders
    })
    setClearTargetTableId(tableId)
  }

  function closeSettlement() {
    setClearTargetTableId(null)
    setClearTargetSnapshot(null)
    setCloseTargetOutCheckId(null)
    setDiscountPercentage('')
    setDiscountMode('percentage')
    resetReceiptPrint()
    setIsTableTransferDialogOpen(false)
    setTabSearchQuery('')
  }

  async function clearTable() {
    if (!clearTargetTableId || !activeClearTarget) {
      return
    }

    setFlash(null)
    setIsClearingTable(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/tables/${clearTargetTableId}/session`,
      {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: activeClearTarget.sessionId })
      },
      'Could not clear the table session.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setIsClearingTable(false)
      return
    }

    setOverview((current) => ({
      ...current,
      sessions: current.sessions.filter((session) => session.id !== activeClearTarget.sessionId),
      orders: current.orders.filter((order) => order.session_id !== activeClearTarget.sessionId),
      serviceRequests: current.serviceRequests.filter(
        (request) => request.session_id !== activeClearTarget.sessionId
      )
    }))

    if (expandedTableId === clearTargetTableId) {
      setExpandedTableId(null)
    }

    closeSettlement()
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Table session cleared.'
    })
    setIsClearingTable(false)
  }

  async function transferTableToTab(tabAccountId = selectedTabAccountId) {
    if (!clearTargetTableId || !activeClearTarget || !tabAccountId) {
      setFlash({ tone: 'error', message: 'Choose a tab account first.' })
      return
    }

    setFlash(null)
    setIsTransferringToTab(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/tables/${clearTargetTableId}/session/transfer-to-tab`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeClearTarget.sessionId,
          tabAccountId
        })
      },
      'Could not transfer the table session to tab.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        setIsTransferringToTab(false)
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setIsTransferringToTab(false)
      return
    }

    const nextData = await refreshOverview()
    if (nextData) {
      setOverview(nextData)
    } else {
      setOverview((current) => ({
        ...current,
        sessions: current.sessions.filter((session) => session.id !== activeClearTarget.sessionId),
        orders: current.orders.filter((order) => order.session_id !== activeClearTarget.sessionId),
        serviceRequests: current.serviceRequests.filter(
          (request) => request.session_id !== activeClearTarget.sessionId
        )
      }))
    }

    if (expandedTableId === clearTargetTableId) {
      setExpandedTableId(null)
    }

    setTabsData(null)
    closeSettlement()
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Table session transferred to tab.'
    })
    setIsTransferringToTab(false)
  }

  async function openOutCheckReceipt(outCheckId: string) {
    setPendingReceiptOutCheckId(outCheckId)

    const result = await apiFetch<{ message?: string; receiptUrl?: string }>(
      `/api/admin/out-checks/${outCheckId}/receipt-token`,
      { method: 'POST' },
      'Could not open the receipt right now.'
    )

    if (!result.ok || !result.data?.receiptUrl) {
      if (!result.ok && result.status === 401) {
        onUnauthorized()
        return
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the receipt right now.' : result.message
      })
      setPendingReceiptOutCheckId(null)
      return
    }

    setPendingReceiptOutCheckId(null)
    const receiptWindow = window.open(result.data.receiptUrl, '_blank')

    if (!receiptWindow) {
      setFlash({
        tone: 'error',
        message: 'Receipt page was blocked. Allow pop-ups and try again.'
      })
    }
  }

  async function closeOutCheck() {
    if (!closeTargetOutCheckId) {
      return
    }

    setFlash(null)
    setIsClosingOutCheck(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/out-checks/${closeTargetOutCheckId}/close-out`,
      { method: 'POST' },
      'Could not close the out check.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setIsClosingOutCheck(false)
      return
    }

    const closedOutCheckId = closeTargetOutCheckId
    setOverview((current) => ({
      ...current,
      outChecks: current.outChecks.filter((outCheck) => outCheck.id !== closedOutCheckId),
      orders: current.orders.filter((order) => order.out_check_id !== closedOutCheckId)
    }))
    closeSettlement()
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Out check closed.'
    })
    setIsClosingOutCheck(false)
  }

  async function transferOutCheckToTab(tabAccountId = selectedTabAccountId) {
    if (!closeTargetOutCheckId || !tabAccountId) {
      setFlash({ tone: 'error', message: 'Choose a tab account first.' })
      return
    }

    setFlash(null)
    setIsTransferringToTab(true)

    const result = await apiFetch<{ message?: string }>(
      `/api/admin/out-checks/${closeTargetOutCheckId}/transfer-to-tab`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tabAccountId })
      },
      'Could not transfer the out check to tab.'
    )

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized()
        return
      }

      setFlash({ tone: 'error', message: result.message })
      setIsTransferringToTab(false)
      return
    }

    const transferredOutCheckId = closeTargetOutCheckId
    setOverview((current) => ({
      ...current,
      outChecks: current.outChecks.filter((outCheck) => outCheck.id !== transferredOutCheckId),
      orders: current.orders.filter((order) => order.out_check_id !== transferredOutCheckId)
    }))
    setTabsData(null)
    closeSettlement()
    setFlash({
      tone: 'success',
      message: result.data?.message ?? 'Out check transferred to tab.'
    })
    setIsTransferringToTab(false)
    void refreshOverview()
  }

  async function recordCashPayment() {
    if (activeSettlementTarget?.kind === 'outCheck') {
      await closeOutCheck()
      return
    }

    await clearTable()
  }

  async function transferActiveTargetToTab() {
    if (activeSettlementTarget?.kind === 'outCheck') {
      await transferOutCheckToTab()
      return
    }

    await transferTableToTab()
  }

  return {
    activeSettlementTarget,
    billableSettlementOrders,
    settlementSubtotalCents,
    settlementReceiptPayload,
    discountMode,
    setDiscountMode,
    discountPercentage,
    setDiscountPercentage,
    receiptLaunchMessage: receiptPrint.receiptLaunchMessage,
    receiptPrintFrameUrl: receiptPrint.receiptPrintFrameUrl,
    isClearingTable,
    isClosingOutCheck,
    isOpeningReceipt: receiptPrint.isOpeningReceipt,
    isTransferringToTab,
    isCreatingInlineTab: false,
    isTableTransferDialogOpen,
    setIsTableTransferDialogOpen,
    tabSearchQuery,
    setTabSearchQuery,
    isLoadingTabs,
    filteredTabs,
    selectedTabAccountId,
    setSelectedTabAccountId,
    selectedTabAccount,
    tabTransferAmountCents,
    pendingReceiptOutCheckId,
    requestClearTable,
    requestCloseOutCheck: setCloseTargetOutCheckId,
    closeSettlement,
    clearTable,
    transferTableToTab,
    openOutCheckReceipt,
    closeOutCheck,
    transferOutCheckToTab,
    recordCashPayment,
    transferActiveTargetToTab,
    launchReceiptPrint: receiptPrint.launchReceiptPrint,
    printReceiptOnWindows: receiptPrint.printReceiptOnWindows,
    handleReceiptFrameLoad: receiptPrint.handleReceiptFrameLoad
  }
}

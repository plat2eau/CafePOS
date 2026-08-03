'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'
import { AdminOrderComposerDialog } from '@/features/admin-console/AdminOrderComposerDialog'
import { KotPrintDialog } from '@/features/admin-console/KotPrintDialog'
import { OrdersOperationsView } from '@/features/admin-console/OrdersOperationsView'
import { ReceiptPrintDialog } from '@/features/admin-console/ReceiptPrintDialog'
import { RemoveOrderItemDialog } from '@/features/admin-console/RemoveOrderItemDialog'
import { SettlementDialogs } from '@/features/admin-console/SettlementDialogs'
import { TablesOperationsView } from '@/features/admin-console/TablesOperationsView'
import { useAdminOrderComposer } from '@/features/admin-console/useAdminOrderComposer'
import { useAdminOrderMutations } from '@/features/admin-console/useAdminOrderMutations'
import { useKotPrintWorkflow } from '@/features/admin-console/useKotPrintWorkflow'
import { useReceiptPrintWorkflow } from '@/features/admin-console/useReceiptPrintWorkflow'
import { useSettlementWorkflow } from '@/features/admin-console/useSettlementWorkflow'
import { FlashMessage } from '@/components/ui/flash-message'
import {
  businessDateToRange,
  getBusinessDateParts,
  normalizeBusinessTimezone
} from '@/lib/business-day'
import { buildReceiptPayloadForOrders, type ReceiptPayload } from '@/lib/receipt-print'
import type {
  AdminConsoleProps,
  FlashState,
  SettlementTarget
} from '@/features/admin-console/types'
import type {
  AdminOrder,
  AdminOutCheck,
  AdminOverviewData
} from '@/lib/admin-data'

type QuickReceiptTarget = {
  label: string
  payload: ReceiptPayload
  settlementTarget: SettlementTarget
}

export default function AdminConsole({
  activeCafeSlug,
  businessTimezone,
  menuCategories,
  menuItems,
  mode = 'orders',
  receiptSettings,
  tables
}: AdminConsoleProps) {
  const router = useRouter()
  const processedOrderTimezone = normalizeBusinessTimezone(businessTimezone)
  const { overview: data, refreshOverview, setOverview: setData } = useAdminLiveSync()
  const [flash, setFlash] = useState<FlashState | null>(null)
  const [expandedTableId, setExpandedTableId] = useState<string | null>(null)
  const [expandedOutCheckId, setExpandedOutCheckId] = useState<string | null>(null)
  const [isAddOrderDialogOpen, setIsAddOrderDialogOpen] = useState(false)
  const [quickReceiptTarget, setQuickReceiptTarget] = useState<QuickReceiptTarget | null>(null)
  const orderComposer = useAdminOrderComposer({
    menuCategories,
    menuItems,
    tables,
    sessions: data.sessions,
    outChecks: data.outChecks,
    isOpen: isAddOrderDialogOpen,
    setFlash,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized'),
    onCreated: () => setIsAddOrderDialogOpen(false)
  })
  const orderMutations = useAdminOrderMutations({
    refreshOverview,
    setOverview: setData,
    setFlash,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })

  useEffect(() => {
    if (expandedTableId && !data.sessions.some((session) => session.table_id === expandedTableId)) {
      setExpandedTableId(null)
    }

    if (expandedOutCheckId && !data.outChecks.some((outCheck) => outCheck.id === expandedOutCheckId)) {
      setExpandedOutCheckId(null)
    }
  }, [
    data.outChecks,
    data.sessions,
    expandedOutCheckId,
    expandedTableId
  ])

  const ordersByTable = useMemo(() => {
    const map = new Map<string, AdminOrder[]>()

    for (const order of data.orders) {
      if (!order.table_id) {
        continue
      }

      const list = map.get(order.table_id)
      if (list) {
        list.push(order)
      } else {
        map.set(order.table_id, [order])
      }
    }

    return map
  }, [data.orders])

  const activeOrders = useMemo(
    () => data.orders.filter((order) => order.status === 'placed' || order.status === 'preparing'),
    [data.orders]
  )
  const processedOrders = useMemo(
    () => {
      const today = getBusinessDateParts(new Date(), processedOrderTimezone, 4)
      const { startAt, endAt } = businessDateToRange(today, processedOrderTimezone, 4)

      return data.orders.filter((order) => {
        if (order.status !== 'served' && order.status !== 'cancelled') {
          return false
        }

        const createdAt = new Date(order.created_at)

        return createdAt >= startAt && createdAt < endAt
      })
    },
    [data.orders, processedOrderTimezone]
  )

  const serviceRequestsByTable = useMemo(() => {
    const map = new Map<string, AdminOverviewData['serviceRequests']>()

    for (const request of data.serviceRequests) {
      const list = map.get(request.table_id)
      if (list) {
        list.push(request)
      } else {
        map.set(request.table_id, [request])
      }
    }

    return map
  }, [data.serviceRequests])

  const tableLabelById = useMemo(
    () => new Map(tables.map((table) => [table.id, table.label])),
    [tables]
  )
  const kotPrint = useKotPrintWorkflow({
    sessions: data.sessions,
    ordersByTable,
    tableLabelById,
    setFlash,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })
  const settlement = useSettlementWorkflow({
    data,
    ordersByTable,
    tableLabelById,
    expandedTableId,
    setExpandedTableId,
    refreshOverview,
    receiptSettings,
    setOverview: setData,
    setFlash,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })
  const quickReceiptPrint = useReceiptPrintWorkflow({
    receiptPayload: quickReceiptTarget?.payload ?? null,
    settlementTarget: quickReceiptTarget?.settlementTarget ?? null,
    setFlash,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })

  function handleAddOutCheckOrder(outCheck: AdminOutCheck) {
    orderComposer.reset()
    orderComposer.setOrderType('out')
    orderComposer.selectOutCheck(outCheck.id)
    setFlash(null)
    setIsAddOrderDialogOpen(true)
  }

  function handleAddTableOrder(tableId: string) {
    orderComposer.reset()
    orderComposer.setOrderType('table')
    orderComposer.setSelectedTableId(tableId)
    setFlash(null)
    setIsAddOrderDialogOpen(true)
  }

  function openAddOrderDialog() {
    orderComposer.reset()
    setFlash(null)
    setIsAddOrderDialogOpen(true)
  }

  function handleOpenTableReceipt(
    tableId: string,
    tableLabel: string,
    session: AdminOverviewData['sessions'][number],
    orders: AdminOrder[]
  ) {
    setQuickReceiptTarget({
      label: tableLabel,
      payload: buildReceiptPayloadForOrders({
        guestName: session.guest_name,
        orders,
        receiptSettings
      }),
      settlementTarget: {
        kind: 'table',
        id: tableId,
        label: tableLabel,
        guestName: session.guest_name,
        guestPhone: session.guest_phone,
        orders
      }
    })
  }

  function handleOpenOutCheckReceipt(outCheck: AdminOutCheck) {
    const label = `Out check ${outCheck.id.slice(0, 8)}`

    setQuickReceiptTarget({
      label,
      payload: buildReceiptPayloadForOrders({
        guestName: outCheck.customer_name,
        orders: outCheck.orders,
        receiptSettings
      }),
      settlementTarget: {
        kind: 'outCheck',
        id: outCheck.id,
        label,
        guestName: outCheck.customer_name,
        guestPhone: outCheck.customer_phone,
        orders: outCheck.orders
      }
    })
  }

  function closeQuickReceiptDialog() {
    quickReceiptPrint.resetReceiptPrint()
    setQuickReceiptTarget(null)
  }

  const content = mode === 'tables' ? (
    <TablesOperationsView
      data={{
        sessions: data.sessions,
        tables,
        ordersByTable,
        outChecks: data.outChecks,
        serviceRequestsByTable
      }}
      busy={{
        isClearingTable: settlement.isClearingTable,
        isClosingOutCheck: settlement.isClosingOutCheck,
        pendingKotTableId: kotPrint.pendingTableId,
        pendingReceiptOutCheckId: settlement.pendingReceiptOutCheckId
      }}
      actions={{
        onAddOrder: openAddOrderDialog,
        onAddTableOrder: handleAddTableOrder,
        onCopyTableLink: async (tableId, tableLabel) => {
          const path = activeCafeSlug
            ? `/c/${activeCafeSlug}/table/${encodeURIComponent(tableId)}`
            : `/table/${encodeURIComponent(tableId)}`
          const href = `${window.location.origin}${path}`

          try {
            await navigator.clipboard.writeText(href)
            setFlash({ tone: 'success', message: `${tableLabel} link copied.` })
          } catch {
            setFlash({ tone: 'error', message: 'Could not copy table link.' })
          }
        },
        onAddOutCheckOrder: handleAddOutCheckOrder,
        onCloseOutCheckRequest: settlement.requestCloseOutCheck,
        onCloseTableRequest: (tableId, tableLabel, session, orders) => {
          settlement.requestClearTable(tableId, tableLabel, session, orders)
        },
        onOpenKotDialog: kotPrint.openDialog,
        onOpenOutCheckKotDialog: kotPrint.openOutCheckDialog,
        onOpenOutCheckReceipt: handleOpenOutCheckReceipt,
        onOpenTableReceipt: handleOpenTableReceipt
      }}
    />
  ) : (
    <OrdersOperationsView
      activeOrders={activeOrders}
      processedOrders={processedOrders}
      orderMutations={orderMutations}
      tableLabelById={tableLabelById}
      onAddOrder={openAddOrderDialog}
      onOpenOrderKotDialog={kotPrint.openOrderDialog}
    />
  )

  return (
    <div className="sectionStack">
      {flash ? <FlashMessage tone={flash.tone}>{flash.message}</FlashMessage> : null}
      {content}
      <RemoveOrderItemDialog
        target={orderMutations.removeOrderItemTarget}
        isRemoving={orderMutations.isRemovingOrderItem}
        onTargetChange={orderMutations.setRemoveOrderItemTarget}
        onConfirm={() => void orderMutations.confirmRemoveOrderItem()}
      />

      <KotPrintDialog
        guestName={kotPrint.targetGuestName}
        orders={kotPrint.targetOrders}
        tableLabel={kotPrint.targetTableLabel}
        pendingTableId={kotPrint.pendingTableId}
        launchMessage={kotPrint.launchMessage}
        printFrameUrl={kotPrint.printFrameUrl}
        onClose={kotPrint.closeDialog}
        onLaunchPrint={(platform) => void kotPrint.launchPrint(platform)}
        onPrintWindows={() => void kotPrint.printOnWindows()}
        onFrameLoad={kotPrint.handleFrameLoad}
      />

      <ReceiptPrintDialog
        target={quickReceiptTarget}
        isOpeningReceipt={quickReceiptPrint.isOpeningReceipt}
        launchMessage={quickReceiptPrint.receiptLaunchMessage}
        printFrameUrl={quickReceiptPrint.receiptPrintFrameUrl}
        onClose={closeQuickReceiptDialog}
        onLaunchPrint={(platform) => void quickReceiptPrint.launchReceiptPrint(platform)}
        onPrintWindows={() => void quickReceiptPrint.printReceiptOnWindows()}
        onFrameLoad={quickReceiptPrint.handleReceiptFrameLoad}
      />

      <SettlementDialogs workflow={settlement} />
      <AdminOrderComposerDialog
        open={isAddOrderDialogOpen}
        onOpenChange={setIsAddOrderDialogOpen}
        composer={orderComposer}
      />
    </div>
  )
}

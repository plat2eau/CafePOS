'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'
import { ActiveOrdersRail } from '@/features/admin-console/ActiveOrdersRail'
import { ActiveServicePanel } from '@/features/admin-console/ActiveServicePanel'
import { AdminConsoleHeader } from '@/features/admin-console/AdminConsoleHeader'
import { AdminOrderComposerDialog } from '@/features/admin-console/AdminOrderComposerDialog'
import { KotPrintDialog } from '@/features/admin-console/KotPrintDialog'
import { RemoveOrderItemDialog } from '@/features/admin-console/RemoveOrderItemDialog'
import { SettlementDialogs } from '@/features/admin-console/SettlementDialogs'
import { useAdminOrderComposer } from '@/features/admin-console/useAdminOrderComposer'
import { useAdminOrderMutations } from '@/features/admin-console/useAdminOrderMutations'
import { useDismissibleMenu } from '@/features/admin-console/useDismissibleMenu'
import { useKotPrintWorkflow } from '@/features/admin-console/useKotPrintWorkflow'
import { useSettlementWorkflow } from '@/features/admin-console/useSettlementWorkflow'
import { FlashMessage } from '@/components/ui/flash-message'
import type {
  AdminConsoleProps,
  FlashState,
} from '@/features/admin-console/types'
import type {
  AdminOrder,
  AdminOutCheck,
  AdminOverviewData,
} from '@/lib/admin-data'

export default function AdminConsole({
  menuCategories,
  menuItems,
  tables
}: AdminConsoleProps) {
  const router = useRouter()
  const { overview: data, refreshOverview, setOverview: setData } = useAdminLiveSync()
  const [flash, setFlash] = useState<FlashState | null>(null)
  const [expandedTableId, setExpandedTableId] = useState<string | null>(null)
  const [expandedOutCheckId, setExpandedOutCheckId] = useState<string | null>(null)
  const [isAddOrderDialogOpen, setIsAddOrderDialogOpen] = useState(false)
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false)
  const [openTableMenuId, setOpenTableMenuId] = useState<string | null>(null)
  const [openOutCheckMenuId, setOpenOutCheckMenuId] = useState<string | null>(null)
  const createMenuRef = useRef<HTMLDivElement | null>(null)
  const tableMenuRef = useRef<HTMLDivElement | null>(null)
  const outCheckMenuRef = useRef<HTMLDivElement | null>(null)
  const createMenuId = useId()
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

  useDismissibleMenu({
    isOpen: isCreateMenuOpen,
    containerRef: createMenuRef,
    onClose: () => setIsCreateMenuOpen(false)
  })
  useDismissibleMenu({
    isOpen: Boolean(openTableMenuId),
    containerRef: tableMenuRef,
    onClose: () => setOpenTableMenuId(null)
  })
  useDismissibleMenu({
    isOpen: Boolean(openOutCheckMenuId),
    containerRef: outCheckMenuRef,
    onClose: () => setOpenOutCheckMenuId(null)
  })

  useEffect(() => {
    if (expandedTableId && !data.sessions.some((session) => session.table_id === expandedTableId)) {
      setExpandedTableId(null)
    }

    if (expandedOutCheckId && !data.outChecks.some((outCheck) => outCheck.id === expandedOutCheckId)) {
      setExpandedOutCheckId(null)
    }

    if (openOutCheckMenuId && !data.outChecks.some((outCheck) => outCheck.id === openOutCheckMenuId)) {
      setOpenOutCheckMenuId(null)
    }
  }, [
    data.outChecks,
    data.sessions,
    expandedOutCheckId,
    expandedTableId,
    openOutCheckMenuId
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
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized'),
    onOpenTableMenuChange: setOpenTableMenuId
  })
  const settlement = useSettlementWorkflow({
    data,
    ordersByTable,
    tableLabelById,
    expandedTableId,
    setExpandedTableId,
    refreshOverview,
    setOverview: setData,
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

  function openAddOrderDialog() {
    orderComposer.reset()
    setFlash(null)
    setIsCreateMenuOpen(false)
    setIsAddOrderDialogOpen(true)
  }

  return (
    <div className="sectionStack">
      <AdminConsoleHeader
        createMenuRef={createMenuRef}
        createMenuId={createMenuId}
        isCreateMenuOpen={isCreateMenuOpen}
        onCreateMenuToggle={() => setIsCreateMenuOpen((current) => !current)}
        onAddOrder={openAddOrderDialog}
      />

      {flash ? <FlashMessage tone={flash.tone}>{flash.message}</FlashMessage> : null}

      <ActiveOrdersRail
        orders={activeOrders}
        orderMutations={orderMutations}
      />
      <ActiveServicePanel
        data={{
          sessions: data.sessions,
          outChecks: data.outChecks,
          ordersByTable,
          serviceRequestsByTable,
          tableLabelById
        }}
        ui={{
          expandedTableId,
          expandedOutCheckId,
          openTableMenuId,
          openOutCheckMenuId
        }}
        refs={{ tableMenuRef, outCheckMenuRef }}
        busy={{
          isClearingTable: settlement.isClearingTable,
          isClosingOutCheck: settlement.isClosingOutCheck,
          pendingKotTableId: kotPrint.pendingTableId,
          pendingReceiptOutCheckId: settlement.pendingReceiptOutCheckId
        }}
        actions={{
          onExpandedTableChange: setExpandedTableId,
          onExpandedOutCheckChange: setExpandedOutCheckId,
          onOpenTableMenuChange: setOpenTableMenuId,
          onOpenOutCheckMenuChange: setOpenOutCheckMenuId,
          onClearTableRequest: (tableId, tableLabel, session, orders) => {
            setOpenTableMenuId(null)
            settlement.requestClearTable(tableId, tableLabel, session, orders)
          },
          onOpenKotDialog: kotPrint.openDialog,
          onAddOutCheckOrder: (outCheck) => {
            setOpenOutCheckMenuId(null)
            handleAddOutCheckOrder(outCheck)
          },
          onOpenOutCheckReceipt: (outCheckId) => {
            setOpenOutCheckMenuId(null)
            void settlement.openOutCheckReceipt(outCheckId)
          },
          onCloseOutCheckRequest: (outCheckId) => {
            setOpenOutCheckMenuId(null)
            settlement.requestCloseOutCheck(outCheckId)
          }
        }}
        controls={{ orderMutations }}
      />
      <RemoveOrderItemDialog
        target={orderMutations.removeOrderItemTarget}
        isRemoving={orderMutations.isRemovingOrderItem}
        onTargetChange={orderMutations.setRemoveOrderItemTarget}
        onConfirm={() => void orderMutations.confirmRemoveOrderItem()}
      />

      <KotPrintDialog
        session={kotPrint.targetSession}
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

      <SettlementDialogs workflow={settlement} />
      <AdminOrderComposerDialog
        open={isAddOrderDialogOpen}
        onOpenChange={setIsAddOrderDialogOpen}
        composer={orderComposer}
      />
    </div>
  )
}

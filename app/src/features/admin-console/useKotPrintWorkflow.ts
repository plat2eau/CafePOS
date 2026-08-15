import type { SyntheticEvent } from 'react'
import { useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { buildKotPayloadForOrders } from '@/lib/kot-print'
import { buildCurrentOriginPrintPageUrl } from '@/lib/print-page-url'
import type {
  AdminOutCheck,
  AdminOrder,
  AdminOverviewData
} from '@/lib/admin-data'
import type { FlashState } from './types'

type UseKotPrintWorkflowOptions = {
  sessions: AdminOverviewData['sessions']
  ordersByTable: Map<string, AdminOrder[]>
  tableLabelById: Map<string, string>
  setFlash: (flash: FlashState | null) => void
  onUnauthorized: () => void
}

export function useKotPrintWorkflow({
  sessions,
  ordersByTable,
  tableLabelById,
  setFlash,
  onUnauthorized
}: UseKotPrintWorkflowOptions) {
  const [pendingTableId, setPendingTableId] = useState<string | null>(null)
  const [dialogTableId, setDialogTableId] = useState<string | null>(null)
  const [dialogOutCheck, setDialogOutCheck] = useState<AdminOutCheck | null>(null)
  const [dialogOrder, setDialogOrder] = useState<AdminOrder | null>(null)
  const [launchMessage, setLaunchMessage] = useState<string | null>(null)
  const [printFrameUrl, setPrintFrameUrl] = useState<string | null>(null)
  const targetSession = sessions.find((session) => session.table_id === dialogTableId) ?? null
  const targetOrders = dialogOrder
    ? [dialogOrder]
    : dialogOutCheck
      ? dialogOutCheck.orders
      : dialogTableId ? ordersByTable.get(dialogTableId) ?? [] : []
  const targetTableLabel = dialogOrder
    ? dialogOrder.table_id
      ? tableLabelById.get(dialogOrder.table_id) ?? `Table ${dialogOrder.table_id}`
      : dialogOrder.out_check_id
        ? `Out check ${dialogOrder.out_check_id.slice(0, 8)}`
        : 'Out order'
    : dialogOutCheck
      ? `Out check ${dialogOutCheck.id.slice(0, 8)}`
      : dialogTableId ? tableLabelById.get(dialogTableId) ?? `Table ${dialogTableId}` : ''
  const targetGuestName = dialogOrder
    ? dialogOrder.guest_name ?? dialogOrder.ordered_by_name
    : dialogOutCheck?.customer_name ?? targetSession?.guest_name ?? null

  function closeDialog() {
    setDialogTableId(null)
    setDialogOutCheck(null)
    setDialogOrder(null)
    setLaunchMessage(null)
    setPrintFrameUrl(null)
  }

  function openDialog(tableId: string) {
    const session = sessions.find((entry) => entry.table_id === tableId)
    const orders = ordersByTable.get(tableId) ?? []

    if (!session || orders.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No orders found for this table.'
      })
      return
    }

    setFlash(null)
    setLaunchMessage(null)
    setDialogOutCheck(null)
    setDialogOrder(null)
    setDialogTableId(tableId)
  }

  function openOutCheckDialog(outCheck: AdminOutCheck) {
    if (outCheck.orders.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No orders found for this out check.'
      })
      return
    }

    setFlash(null)
    setLaunchMessage(null)
    setDialogTableId(null)
    setDialogOrder(null)
    setDialogOutCheck(outCheck)
  }

  function openOrderDialog(order: AdminOrder) {
    if (order.items.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No items found for this order.'
      })
      return
    }

    setFlash(null)
    setLaunchMessage(null)
    setDialogTableId(null)
    setDialogOutCheck(null)
    setDialogOrder(order)
  }

  async function createPrintToken() {
    if (!targetGuestName || targetOrders.length === 0) {
      setFlash({
        tone: 'error',
        message: 'No orders found for this KOT.'
      })
      return null
    }

    const payload = buildKotPayloadForOrders({
      tableLabel: targetTableLabel,
      guestName: targetGuestName,
      orders: targetOrders
    })

    const result = await apiFetch<{ token?: string; kotUrl?: string; message?: string }>(
      '/api/admin/print/kot-token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload })
      },
      'Could not open the KOT right now.'
    )

    if (!result.ok || !result.data?.token) {
      if (!result.ok && result.status === 401) {
        onUnauthorized()
        return null
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the KOT right now.' : result.message
      })
      return null
    }

    return result.data
  }

  async function loadBluetoothPrintJson(responseUrl: URL) {
    const result = await apiFetch<unknown>(
      responseUrl.toString(),
      {
        method: 'GET',
        cache: 'no-store'
      },
      'Could not load KOT print JSON before launch.'
    )

    if (!result.ok) {
      setLaunchMessage(result.message)
      return false
    }

    console.log('KOT Bluetooth print JSON', result.data)
    return true
  }

  async function launchPrint(platform: 'android' | 'ios') {
    if (!dialogTableId && !dialogOutCheck && !dialogOrder) {
      return
    }

    setPendingTableId(dialogTableId ?? dialogOutCheck?.id ?? dialogOrder?.id ?? null)
    setLaunchMessage(
      platform === 'android'
        ? 'If nothing opens, try this page in Android Chrome instead of the installed app.'
        : 'If nothing opens, enable Browser Print in the iOS Bluetooth Print app settings first.'
    )

    const result = await createPrintToken()

    if (!result?.token) {
      setPendingTableId(null)
      return
    }

    const responseUrl = new URL(
      `/api/print/kot?token=${encodeURIComponent(result.token)}`,
      window.location.origin
    )
    await loadBluetoothPrintJson(responseUrl)
    window.location.href =
      platform === 'android'
        ? `my.bluetoothprint.scheme://${responseUrl.toString()}`
        : `bprint://${responseUrl.toString()}`
    setPendingTableId(null)
  }

  async function printOnWindows() {
    if (!dialogTableId && !dialogOutCheck && !dialogOrder) {
      return
    }

    setPendingTableId(dialogTableId ?? dialogOutCheck?.id ?? dialogOrder?.id ?? null)
    setLaunchMessage('Opening Windows print dialog...')

    const result = await createPrintToken()

    if (!result?.token) {
      setPendingTableId(null)
      return
    }

    setPrintFrameUrl(buildCurrentOriginPrintPageUrl('/print/kot', result.token))
    setPendingTableId(null)
  }

  function handleFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    const frameWindow = event.currentTarget.contentWindow

    if (!frameWindow) {
      setLaunchMessage('Could not open the Windows print dialog.')
      return
    }

    try {
      frameWindow.focus()
      frameWindow.print()
      setLaunchMessage('Windows print dialog opened.')
    } catch {
      setLaunchMessage('Could not open the Windows print dialog from this domain.')
    }
  }

  return {
    pendingTableId,
    targetSession,
    targetGuestName,
    targetOrders,
    targetTableLabel,
    launchMessage,
    printFrameUrl,
    openDialog,
    openOutCheckDialog,
    openOrderDialog,
    closeDialog,
    launchPrint,
    printOnWindows,
    handleFrameLoad
  }
}

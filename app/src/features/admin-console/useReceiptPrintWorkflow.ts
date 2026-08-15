import type { SyntheticEvent } from 'react'
import { useCallback, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { buildCurrentOriginPrintPageUrl } from '@/lib/print-page-url'
import type { ReceiptPayload } from '@/lib/receipt-print'
import type { FlashState, SettlementTarget } from './types'

type UseReceiptPrintWorkflowOptions = {
  receiptPayload: ReceiptPayload | null
  settlementTarget: SettlementTarget | null
  setFlash: (flash: FlashState | null) => void
  onUnauthorized: () => void
}

export function useReceiptPrintWorkflow({
  receiptPayload,
  settlementTarget,
  setFlash,
  onUnauthorized
}: UseReceiptPrintWorkflowOptions) {
  const [isOpeningReceipt, setIsOpeningReceipt] = useState(false)
  const [receiptLaunchMessage, setReceiptLaunchMessage] = useState<string | null>(null)
  const [receiptPrintFrameUrl, setReceiptPrintFrameUrl] = useState<string | null>(null)

  const resetReceiptPrint = useCallback(() => {
    setReceiptLaunchMessage(null)
    setReceiptPrintFrameUrl(null)
  }, [])

  async function createReceiptToken() {
    if (!receiptPayload || !settlementTarget) {
      setFlash({ tone: 'error', message: 'No receipt is available for this service.' })
      return null
    }

    const result = await apiFetch<{ token?: string; receiptUrl?: string; message?: string }>(
      '/api/admin/print/receipt-token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: receiptPayload })
      },
      'Could not open the receipt right now.'
    )

    if (!result.ok || !result.data?.token) {
      if (!result.ok && result.status === 401) {
        onUnauthorized()
        return null
      }

      setFlash({
        tone: 'error',
        message: result.ok ? 'Could not open the receipt right now.' : result.message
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
      'Could not load receipt print JSON before launch.'
    )

    if (!result.ok) {
      setReceiptLaunchMessage(result.message)
      return false
    }

    console.log('Receipt Bluetooth print JSON', result.data)
    return true
  }

  async function launchReceiptPrint(platform: 'android' | 'ios') {
    setIsOpeningReceipt(true)
    setReceiptLaunchMessage(
      platform === 'android'
        ? 'If nothing opens, try this page in Android Chrome instead of the installed app.'
        : 'If nothing opens, enable Browser Print in the iOS Bluetooth Print app settings first.'
    )

    const result = await createReceiptToken()

    if (!result?.token) {
      setIsOpeningReceipt(false)
      return
    }

    const responseUrl = new URL(
      `/api/print/receipt?token=${encodeURIComponent(result.token)}`,
      window.location.origin
    )
    await loadBluetoothPrintJson(responseUrl)
    window.location.href =
      platform === 'android'
        ? `my.bluetoothprint.scheme://${responseUrl.toString()}`
        : `bprint://${responseUrl.toString()}`
    setIsOpeningReceipt(false)
  }

  async function printReceiptOnWindows() {
    setIsOpeningReceipt(true)
    setReceiptLaunchMessage('Opening Windows print dialog...')

    const result = await createReceiptToken()

    if (!result?.token) {
      setIsOpeningReceipt(false)
      return
    }

    setReceiptPrintFrameUrl(buildCurrentOriginPrintPageUrl('/print/receipt', result.token))
    setIsOpeningReceipt(false)
  }

  function handleReceiptFrameLoad(event: SyntheticEvent<HTMLIFrameElement>) {
    const frameWindow = event.currentTarget.contentWindow

    if (!frameWindow) {
      setReceiptLaunchMessage('Could not open the Windows print dialog.')
      return
    }

    window.setTimeout(() => {
      try {
        frameWindow.focus()
        frameWindow.print()
        setReceiptLaunchMessage('Windows print dialog opened.')
      } catch {
        setReceiptLaunchMessage('Could not open the Windows print dialog from this domain.')
      }
    }, 150)
  }

  return {
    isOpeningReceipt,
    receiptLaunchMessage,
    receiptPrintFrameUrl,
    resetReceiptPrint,
    launchReceiptPrint,
    printReceiptOnWindows,
    handleReceiptFrameLoad
  }
}

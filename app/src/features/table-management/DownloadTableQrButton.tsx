'use client'

import QRCode from 'qrcode'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AdminTable } from '@cafepos/backend-contract'

export function DownloadTableQrButton({ table }: { table: AdminTable }) {
  async function download() {
    try {
      const href = `${window.location.origin}${table.qrPath}`
      const dataUrl = await QRCode.toDataURL(href, { width: 1024, margin: 4, errorCorrectionLevel: 'M' })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `table-${table.id}-qr.png`
      link.click()
    } catch {
      toast.error('Could not download table QR code.')
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" aria-label={`Download QR for ${table.label}`}
      title="Download QR" onClick={() => { void download() }}>
      <Download className="size-4" aria-hidden="true" />
    </Button>
  )
}

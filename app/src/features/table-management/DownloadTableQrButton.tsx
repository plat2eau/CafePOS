'use client'

import { getTableQrUrl } from './qr-link'

import QRCode from 'qrcode'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export function DownloadTableQrButton({ token }: { token: string }) {
  async function download() {
    try {
      const href = getTableQrUrl(`/q/${token}`)
      const dataUrl = await QRCode.toDataURL(href, { width: 1024, margin: 4, errorCorrectionLevel: 'M' })
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `qr-${token}.png`
      link.click()
    } catch {
      toast.error('Could not download table QR code.')
    }
  }

  return (
    <Button type="button" variant="soft" size="icon" className="size-9 shrink-0" aria-label={`Download QR ${token}`}
      title="Download QR" onClick={() => { void download() }}>
      <Download className="size-4" aria-hidden="true" />
    </Button>
  )
}

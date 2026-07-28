'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { getTableLiveTicketPath, useLiveSocket } from '@/lib/live-client'

type GuestOrderHistoryPollerProps = {
  active?: boolean
  cafeSlug?: string
  intervalMs?: number
  tableId: string
}

export default function GuestOrderHistoryPoller({
  active = true,
  cafeSlug,
  tableId
}: GuestOrderHistoryPollerProps) {
  const router = useRouter()

  const handleTableLiveEvent = useCallback((event: LiveEvent) => {
    if (event.type === 'table.orders.changed' || event.type === 'table.session.changed') {
      router.refresh()
    }
  }, [router])
  const handleUnauthorized = useCallback(() => {
    router.refresh()
  }, [router])

  useLiveSocket({
    active,
    ticketPath: getTableLiveTicketPath(tableId, cafeSlug),
    onEvent: handleTableLiveEvent,
    onUnauthorized: handleUnauthorized
  })

  return null
}

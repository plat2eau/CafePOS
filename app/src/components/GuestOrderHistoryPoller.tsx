'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { useLiveSocket } from '@/lib/live-client'

type GuestOrderHistoryPollerProps = {
  active?: boolean
  intervalMs?: number
  tableId: string
}

export default function GuestOrderHistoryPoller({
  active = true,
  tableId
}: GuestOrderHistoryPollerProps) {
  const router = useRouter()

  const handleTableLiveEvent = useCallback((event: LiveEvent) => {
    if (event.type === 'table.orders.changed' || event.type === 'table.session.changed') {
      router.refresh()
    }
  }, [router])

  useLiveSocket({
    active,
    ticketPath: `/api/live/tables/${encodeURIComponent(tableId)}/ticket`,
    onEvent: handleTableLiveEvent
  })

  return null
}

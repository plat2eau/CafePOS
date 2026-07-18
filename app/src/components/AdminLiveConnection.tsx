'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { dispatchAdminLiveEvent, getAdminLiveTicketPath, useLiveSocket } from '@/lib/live-client'

export default function AdminLiveConnection() {
  const router = useRouter()

  const handleAdminLiveEvent = useCallback((event: LiveEvent) => {
    dispatchAdminLiveEvent(event)

    if (event.type === 'admin.auth.invalid') {
      router.replace('/admin/login?error=unauthorized')
    }
  }, [router])

  useLiveSocket({
    ticketPath: getAdminLiveTicketPath(),
    onEvent: handleAdminLiveEvent,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })

  return null
}


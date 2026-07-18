'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { useAdminLiveEvent } from '@/lib/live-client'

type AdminSessionHeartbeatProps = {
  intervalMs?: number
}

export default function AdminSessionHeartbeat({}: AdminSessionHeartbeatProps) {
  const router = useRouter()

  const handleAdminLiveEvent = useCallback((event: LiveEvent) => {
    if (event.type === 'admin.auth.invalid') {
      router.replace('/admin/login?error=unauthorized')
    }
  }, [router])

  useAdminLiveEvent(handleAdminLiveEvent)

  return null
}

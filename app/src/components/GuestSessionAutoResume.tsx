'use client'

import { useEffect, useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { apiFetch } from '@/lib/api-client'
import { getTableSessionStorageKey } from '@/lib/table-session'

type GuestSessionAutoResumeProps = {
  tableId: string
  cafeSlug?: string
  activeSessionId: string | null
  canAccessOrdering: boolean
}

export default function GuestSessionAutoResume({
  tableId,
  cafeSlug,
  activeSessionId,
  canAccessOrdering
}: GuestSessionAutoResumeProps) {
  const router = useRouter()
  const restoreAttemptedRef = useRef(false)
  const [, startTransition] = useTransition()

  useEffect(() => {
    const storageKey = getTableSessionStorageKey(tableId, cafeSlug)
    const restoreUrl = cafeSlug
      ? `/api/c/${cafeSlug}/table/${tableId}/session/restore`
      : `/api/table/${tableId}/session/restore`
    const logoutUrl = cafeSlug
      ? `/api/c/${cafeSlug}/table/${tableId}/session/logout`
      : `/api/table/${tableId}/session/logout`

    async function logoutGuestSession() {
      window.localStorage.removeItem(storageKey)
      await apiFetch<{ ok: boolean }>(
        logoutUrl,
        {
          method: 'POST',
          cache: 'no-store'
        },
        'Could not clear the table session.'
      )
    }

    if (!activeSessionId) {
      restoreAttemptedRef.current = false
      window.localStorage.removeItem(storageKey)
      return
    }

    if (canAccessOrdering) {
      window.localStorage.setItem(storageKey, activeSessionId)
      restoreAttemptedRef.current = false
      return
    }

    if (restoreAttemptedRef.current) {
      return
    }

    const storedSessionId = window.localStorage.getItem(storageKey)

    if (storedSessionId !== activeSessionId) {
      restoreAttemptedRef.current = false
      void logoutGuestSession()
      return
    }

    restoreAttemptedRef.current = true
    let cancelled = false

    async function restoreGuestSession() {
      const result = await apiFetch<{ ok: boolean }>(
        restoreUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            sessionId: storedSessionId
          })
        },
        'Could not restore the table session.'
      )

      if (!result.ok) {
        window.localStorage.removeItem(storageKey)
        return
      }

      if (!cancelled) {
        startTransition(() => {
          router.refresh()
        })
      }
    }

    void restoreGuestSession()

    return () => {
      cancelled = true
    }
  }, [activeSessionId, cafeSlug, canAccessOrdering, router, startTransition, tableId])

  return null
}

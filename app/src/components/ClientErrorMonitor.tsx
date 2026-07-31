'use client'

import { useEffect } from 'react'

import { captureClientError } from '@/lib/error-monitoring'

export default function ClientErrorMonitor() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      captureClientError(event.error ?? event.message)
    }
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      captureClientError(event.reason)
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)

    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  return null
}

'use client'

import { useEffect } from 'react'

import { Button } from '@/components/ui/button'
import { captureClientError } from '@/lib/error-monitoring'
import { platformBranding } from '@/lib/platform-branding'

export default function ErrorBoundary({
  error
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    captureClientError(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-start justify-center gap-4 px-6">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
        {platformBranding.appName}
      </p>
      <h1 className="text-3xl font-semibold text-foreground">Something went wrong.</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        The issue has been captured. Try again, or return to the previous screen.
      </p>
      <Button type="button" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </main>
  )
}

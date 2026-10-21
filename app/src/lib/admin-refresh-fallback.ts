export const adminRefreshIntervalMs = 30_000

// WebSocket refreshes remain immediate; this recovers missed events while staff
// are viewing the app. A tick never queues another request behind an active one.
export function startAdminRefreshFallback({
  browserWindow,
  browserDocument,
  canRefresh,
  refresh
}: {
  browserWindow: Pick<Window, 'addEventListener' | 'removeEventListener' | 'setInterval' | 'clearInterval' | 'navigator'>
  browserDocument: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>
  canRefresh: () => boolean
  refresh: () => void
}) {
  const refreshIfEligible = () => {
    if (browserDocument.visibilityState === 'visible' &&
        browserWindow.navigator.onLine && canRefresh()) {
      refresh()
    }
  }

  const intervalId = browserWindow.setInterval(refreshIfEligible, adminRefreshIntervalMs)
  browserDocument.addEventListener('visibilitychange', refreshIfEligible)
  browserWindow.addEventListener('online', refreshIfEligible)

  return () => {
    browserWindow.clearInterval(intervalId)
    browserDocument.removeEventListener('visibilitychange', refreshIfEligible)
    browserWindow.removeEventListener('online', refreshIfEligible)
  }
}

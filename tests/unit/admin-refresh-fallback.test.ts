import { afterEach, describe, expect, test, vi } from 'vitest'
import { adminRefreshIntervalMs, startAdminRefreshFallback } from '@/lib/admin-refresh-fallback'

function setup() {
  vi.useFakeTimers()
  const windowEvents = new EventTarget()
  const documentEvents = new EventTarget()
  const navigatorState = { onLine: true }
  const browserWindow = {
    navigator: navigatorState as Navigator,
    addEventListener: windowEvents.addEventListener.bind(windowEvents),
    removeEventListener: windowEvents.removeEventListener.bind(windowEvents),
    setInterval: ((callback: () => void, delay: number) => setInterval(callback, delay)) as unknown as Window['setInterval'],
    clearInterval: ((id: number) => clearInterval(id)) as Window['clearInterval']
  }
  const browserDocument = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents)
  }
  let eligible = true
  const refresh = vi.fn()
  const stop = startAdminRefreshFallback({
    browserWindow, browserDocument, refresh, canRefresh: () => eligible
  })
  return { browserWindow, navigatorState, browserDocument, windowEvents, documentEvents, refresh, stop,
    setEligible: (value: boolean) => { eligible = value } }
}

afterEach(() => { vi.useRealTimers() })

describe('admin refresh fallback', () => {
  test('refreshes at the fallback interval without an initial duplicate fetch', () => {
    const context = setup()
    expect(context.refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(adminRefreshIntervalMs)
    expect(context.refresh).toHaveBeenCalledTimes(1)
    context.stop()
  })

  test('suppresses hidden and offline polling; resumes immediately when eligible', () => {
    const context = setup()
    context.browserDocument.visibilityState = 'hidden'
    vi.advanceTimersByTime(adminRefreshIntervalMs * 2)
    expect(context.refresh).not.toHaveBeenCalled()
    context.browserDocument.visibilityState = 'visible'
    context.navigatorState.onLine = false
    context.documentEvents.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(adminRefreshIntervalMs)
    expect(context.refresh).not.toHaveBeenCalled()
    context.navigatorState.onLine = true
    context.windowEvents.dispatchEvent(new Event('online'))
    expect(context.refresh).toHaveBeenCalledTimes(1)
    context.documentEvents.dispatchEvent(new Event('visibilitychange'))
    expect(context.refresh).toHaveBeenCalledTimes(2)
    context.stop()
  })

  test('does not enqueue work while a request is in flight or auth has failed', () => {
    const context = setup()
    context.setEligible(false)
    vi.advanceTimersByTime(adminRefreshIntervalMs * 3)
    context.windowEvents.dispatchEvent(new Event('online'))
    expect(context.refresh).not.toHaveBeenCalled()
    context.setEligible(true)
    vi.advanceTimersByTime(adminRefreshIntervalMs)
    expect(context.refresh).toHaveBeenCalledTimes(1)
    context.stop()
  })

  test('cleanup removes the timer and recovery listeners', () => {
    const context = setup()
    context.stop()
    vi.advanceTimersByTime(adminRefreshIntervalMs * 3)
    context.windowEvents.dispatchEvent(new Event('online'))
    context.documentEvents.dispatchEvent(new Event('visibilitychange'))
    expect(context.refresh).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
})

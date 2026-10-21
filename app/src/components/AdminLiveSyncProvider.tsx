'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { startAdminRefreshFallback } from '@/lib/admin-refresh-fallback'
import { fetchAdminOverviewResult } from '@/lib/admin-api-client'
import { closeLiveConnection, getAdminLiveTicketPath, useLiveSocket } from '@/lib/live-client'
import type { AdminOrder, AdminOverviewData, AdminServiceRequest } from '@/lib/admin-data'

export type AdminNotice = {
  id: string
  kind: 'order' | 'service'
  tableId: string | null
  title: string
  message: string
}

type AdminLiveSyncContextValue = {
  error: string | null
  isLoading: boolean
  lastSyncedAt: Date | null
  notices: AdminNotice[]
  overview: AdminOverviewData
  dismissNotice: (id: string) => void
  refreshOverview: () => Promise<AdminOverviewData | null>
  setOverview: Dispatch<SetStateAction<AdminOverviewData>>
}

type AdminLiveSyncProviderProps = {
  children: ReactNode
  cafeId: string
  initialOverview: AdminOverviewData
}

const AdminLiveSyncContext = createContext<AdminLiveSyncContextValue | null>(null)
const seenNoticeStorageKey = 'cafepos-admin-seen-notices'

function getSeenNoticeStorageKey(cafeId: string) {
  return `${seenNoticeStorageKey}:${cafeId}`
}

function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function buildOrderNotice(order: AdminOrder): AdminNotice {
  return {
    id: `order:${order.id}`,
    kind: 'order',
    tableId: order.table_id,
    title: `${order.ordered_by_name || order.guest_name || 'Guest'} placed an order`,
    message: order.table_id
      ? `Table ${order.table_id} just placed a new order for ${toPrice(order.total_cents)}.`
      : `A new order was added to an out check for ${toPrice(order.total_cents)}.`
  }
}

function buildServiceNotice(request: AdminServiceRequest): AdminNotice {
  return {
    id: `service:${request.id}`,
    kind: 'service',
    tableId: request.table_id,
    title: `${request.guest_name ?? 'Guest'} needs the staff`,
    message: `Table ${request.table_id} requested ${
      request.request_type === 'payment' ? 'payment' : 'assistance'
    }.`
  }
}

function getOverviewOrderIds(overview: AdminOverviewData) {
  return new Set(overview.orders.map((order) => order.id))
}

function getOverviewServiceRequestIds(overview: AdminOverviewData) {
  return new Set(overview.serviceRequests.map((request) => request.id))
}

export function AdminLiveSyncProvider({
  cafeId,
  children,
  initialOverview
}: AdminLiveSyncProviderProps) {
  const router = useRouter()
  const [overview, setOverview] = useState(initialOverview)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const [notices, setNotices] = useState<AdminNotice[]>([])
  const mountedRef = useRef(false)
  const refreshGenerationRef = useRef(0)
  const isHandlingAuthFailureRef = useRef(false)
  const refreshRequestRef = useRef<Promise<AdminOverviewData | null> | null>(null)
  const needsFollowUpRefreshRef = useRef(false)
  const previousOrderIdsRef = useRef(getOverviewOrderIds(initialOverview))
  const previousServiceRequestIdsRef = useRef(getOverviewServiceRequestIds(initialOverview))
  const seenNoticeIdsRef = useRef<Set<string>>(new Set())
  const currentSeenNoticeStorageKey = useMemo(() => getSeenNoticeStorageKey(cafeId), [cafeId])

  const handleAuthFailure = useCallback(() => {
    if (isHandlingAuthFailureRef.current) {
      return
    }

    isHandlingAuthFailureRef.current = true
    closeLiveConnection(getAdminLiveTicketPath())
    setNotices([])
    setError('Admin session is unauthorized.')
    router.replace('/admin/login?error=unauthorized')
  }, [router])

  const persistSeenNoticeIds = useCallback((nextIds: Set<string>) => {
    seenNoticeIdsRef.current = nextIds
    window.sessionStorage.setItem(currentSeenNoticeStorageKey, JSON.stringify(Array.from(nextIds)))
  }, [currentSeenNoticeStorageKey])

  const reconcileOverview = useCallback(
    (nextOverview: AdminOverviewData) => {
      const nextOrderIds = getOverviewOrderIds(nextOverview)
      const nextServiceRequestIds = getOverviewServiceRequestIds(nextOverview)
      const newOrderNotices = nextOverview.orders
        .filter((order) => !previousOrderIdsRef.current.has(order.id))
        .map(buildOrderNotice)
        .filter((notice) => !seenNoticeIdsRef.current.has(notice.id))
      const newServiceNotices = nextOverview.serviceRequests
        .filter((request) => !previousServiceRequestIdsRef.current.has(request.id))
        .map(buildServiceNotice)
        .filter((notice) => !seenNoticeIdsRef.current.has(notice.id))
      const nextNotices = [...newServiceNotices, ...newOrderNotices]

      previousOrderIdsRef.current = nextOrderIds
      previousServiceRequestIdsRef.current = nextServiceRequestIds

      if (nextNotices.length > 0) {
        const persistedNoticeIds = new Set(seenNoticeIdsRef.current)

        for (const notice of nextNotices) {
          persistedNoticeIds.add(notice.id)
        }

        persistSeenNoticeIds(persistedNoticeIds)
        setNotices((current) => [...nextNotices, ...current].slice(0, 4))
      }

      setOverview(nextOverview)
      setLastSyncedAt(new Date())
      setError(null)
    },
    [persistSeenNoticeIds]
  )

  const refreshOverview = useCallback(async () => {
    if (!mountedRef.current || isHandlingAuthFailureRef.current) return null

    if (refreshRequestRef.current) {
      needsFollowUpRefreshRef.current = true
      return refreshRequestRef.current
    }

    setIsLoading(true)
    const generation = refreshGenerationRef.current

    const runRefresh = async (): Promise<AdminOverviewData | null> => {
      const result = await fetchAdminOverviewResult()

      if (!mountedRef.current || generation !== refreshGenerationRef.current || isHandlingAuthFailureRef.current) {
        return null
      }

      if (!result.ok) {
        if (result.status === 401) {
          handleAuthFailure()
        }

        setError(result.message)
        return null
      }

      reconcileOverview(result.data)
      return result.data
    }

    const request = (async () => {
      let latest = await runRefresh()

      while (needsFollowUpRefreshRef.current && mountedRef.current &&
             generation === refreshGenerationRef.current && !isHandlingAuthFailureRef.current) {
        needsFollowUpRefreshRef.current = false
        latest = await runRefresh()
      }

      return latest
    })().finally(() => {
      if (refreshRequestRef.current !== request) return

      refreshRequestRef.current = null
      needsFollowUpRefreshRef.current = false

      if (mountedRef.current) {
        setIsLoading(false)
      }
    })

    refreshRequestRef.current = request
    return request
  }, [handleAuthFailure, reconcileOverview])

  const dismissNotice = useCallback((id: string) => {
    setNotices((current) => current.filter((notice) => notice.id !== id))
  }, [])

  const handleAdminLiveEvent = useCallback(
    (event: LiveEvent) => {
      if (event.type === 'admin.auth.invalid') {
        handleAuthFailure()
        return
      }

      if (event.type === 'admin.overview.changed') {
        void refreshOverview()
      }
    },
    [handleAuthFailure, refreshOverview]
  )

  useLiveSocket({
    ticketPath: getAdminLiveTicketPath(),
    onEvent: handleAdminLiveEvent,
    onUnauthorized: handleAuthFailure
  })

  useEffect(() => {
    refreshGenerationRef.current += 1
    previousOrderIdsRef.current = getOverviewOrderIds(initialOverview)
    previousServiceRequestIdsRef.current = getOverviewServiceRequestIds(initialOverview)
    refreshRequestRef.current = null
    needsFollowUpRefreshRef.current = false
    setOverview(initialOverview)
    setNotices([])
    setError(null)
    setIsLoading(false)
    setLastSyncedAt(new Date())
  }, [cafeId, initialOverview])

  useEffect(() => {
    isHandlingAuthFailureRef.current = false
  }, [cafeId])

  useEffect(() => {
    mountedRef.current = true
    setLastSyncedAt(new Date())

    const storedSeenNotices = window.sessionStorage.getItem(currentSeenNoticeStorageKey)

    if (storedSeenNotices) {
      try {
        seenNoticeIdsRef.current = new Set(JSON.parse(storedSeenNotices) as string[])
      } catch {
        window.sessionStorage.removeItem(currentSeenNoticeStorageKey)
      }
    } else {
      seenNoticeIdsRef.current = new Set()
    }

    const stopFallback = startAdminRefreshFallback({
      browserWindow: window,
      browserDocument: document,
      canRefresh: () => mountedRef.current && !isHandlingAuthFailureRef.current &&
        !refreshRequestRef.current,
      refresh: () => { void refreshOverview() }
    })

    return () => {
      mountedRef.current = false
      refreshGenerationRef.current += 1
      refreshRequestRef.current = null
      needsFollowUpRefreshRef.current = false
      stopFallback()
    }
  }, [currentSeenNoticeStorageKey, refreshOverview])

  const value = useMemo<AdminLiveSyncContextValue>(
    () => ({
      error,
      isLoading,
      lastSyncedAt,
      notices,
      overview,
      dismissNotice,
      refreshOverview,
      setOverview
    }),
    [dismissNotice, error, isLoading, lastSyncedAt, notices, overview, refreshOverview]
  )

  return (
    <AdminLiveSyncContext.Provider value={value}>
      {children}
    </AdminLiveSyncContext.Provider>
  )
}

export function useAdminLiveSync() {
  const context = useContext(AdminLiveSyncContext)

  if (!context) {
    throw new Error('useAdminLiveSync must be used inside AdminLiveSyncProvider.')
  }

  return context
}

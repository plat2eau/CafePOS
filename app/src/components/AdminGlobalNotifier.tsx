'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { LiveEvent } from '@cafepos/backend-contract'
import { ActionGroup } from '@/components/ui/action-group'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import { SummaryRow } from '@/components/ui/summary-row'
import { apiFetch } from '@/lib/api-client'
import { useLiveSocket } from '@/lib/live-client'
import type { AdminOrder, AdminOverviewData, AdminServiceRequest } from '@/lib/admin-data'

type AdminGlobalNotifierProps = {
  intervalMs?: number
}

const defaultNotificationSoundSrc = '/soundreality-telephone-ring-129620.mp3'
const notificationSoundSrc =
  process.env.NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH?.trim() || defaultNotificationSoundSrc
const seenNoticeStorageKey = 'cafepos-admin-seen-notices'
const soundPromptDismissedStorageKey = 'cafepos-admin-sound-prompt-dismissed'
const soundReadyStorageKey = 'cafepos-admin-sound-ready'

type Notice = {
  id: string
  kind: 'order' | 'service'
  tableId: string | null
  title: string
  message: string
}

function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function buildOrderNotice(order: AdminOrder): Notice {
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

function buildServiceNotice(request: AdminServiceRequest): Notice {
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

export default function AdminGlobalNotifier({}: AdminGlobalNotifierProps) {
  const router = useRouter()
  const [notices, setNotices] = useState<Notice[]>([])
  const [isSoundReady, setIsSoundReady] = useState(false)
  const [isTestingSound, setIsTestingSound] = useState(false)
  const [soundStatusMessage, setSoundStatusMessage] = useState<string | null>(null)
  const [isSoundPromptDismissed, setIsSoundPromptDismissed] = useState(false)
  const initializedRef = useRef(false)
  const seenOrderIdsRef = useRef<Set<string>>(new Set())
  const seenServiceRequestIdsRef = useRef<Set<string>>(new Set())
  const seenNoticeIdsRef = useRef<Set<string>>(new Set())
  const audioContextRef = useRef<AudioContext | null>(null)
  const audioElementRef = useRef<HTMLAudioElement | null>(null)
  const mountedRef = useRef(true)

  const createAudioElement = useCallback((src: string) => {
    const audio = new Audio(src)
    audio.preload = 'auto'
    audio.loop = false
    audio.load()
    return audio
  }, [])

  const ensureAudioReady = useCallback(async () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new window.AudioContext()
    }

    await audioContextRef.current.resume().catch(() => undefined)

    if (!audioElementRef.current) {
      audioElementRef.current = createAudioElement(notificationSoundSrc)
    }
  }, [createAudioElement])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const storedSeenNotices = window.sessionStorage.getItem(seenNoticeStorageKey)

    if (storedSeenNotices) {
      try {
        const parsed = JSON.parse(storedSeenNotices) as string[]
        seenNoticeIdsRef.current = new Set(parsed)
      } catch {
        window.sessionStorage.removeItem(seenNoticeStorageKey)
      }
    }

    if (window.sessionStorage.getItem(soundReadyStorageKey) === 'true') {
      setIsSoundReady(true)
    }

    if (window.sessionStorage.getItem(soundPromptDismissedStorageKey) === 'true') {
      setIsSoundPromptDismissed(true)
    }
  }, [])

  function persistSeenNoticeIds(nextIds: Set<string>) {
    seenNoticeIdsRef.current = nextIds
    window.sessionStorage.setItem(seenNoticeStorageKey, JSON.stringify(Array.from(nextIds)))
  }

  useEffect(() => {
    function warmUpAudio() {
      void ensureAudioReady()
    }

    window.addEventListener('pointerdown', warmUpAudio)
    window.addEventListener('keydown', warmUpAudio)

    return () => {
      window.removeEventListener('pointerdown', warmUpAudio)
      window.removeEventListener('keydown', warmUpAudio)
      void audioContextRef.current?.close().catch(() => undefined)
      audioContextRef.current = null
      audioElementRef.current = null
    }
  }, [ensureAudioReady])

  const playFallbackNotificationSound = useCallback(async () => {
      const context = audioContextRef.current

      if (!context) {
        return
      }

      if (context.state === 'suspended') {
        await context.resume().catch(() => undefined)
      }

      if (context.state !== 'running') {
        return
      }

      const gain = context.createGain()
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42)
      gain.connect(context.destination)

      const firstTone = context.createOscillator()
      firstTone.type = 'triangle'
      firstTone.frequency.setValueAtTime(880, context.currentTime)
      firstTone.connect(gain)
      firstTone.start(context.currentTime)
      firstTone.stop(context.currentTime + 0.14)

      const secondTone = context.createOscillator()
      secondTone.type = 'triangle'
      secondTone.frequency.setValueAtTime(1175, context.currentTime + 0.16)
      secondTone.connect(gain)
      secondTone.start(context.currentTime + 0.16)
      secondTone.stop(context.currentTime + 0.3)
  }, [])

  const playNotificationSound = useCallback(async () => {
      await ensureAudioReady()

      if (!audioElementRef.current) {
        audioElementRef.current = createAudioElement(notificationSoundSrc)
      }

      try {
        audioElementRef.current.pause()
        audioElementRef.current.currentTime = 0
        await audioElementRef.current.play()
      } catch {
        if (notificationSoundSrc !== defaultNotificationSoundSrc) {
          try {
            audioElementRef.current = createAudioElement(defaultNotificationSoundSrc)
            await audioElementRef.current.play()
            return
          } catch {
            // Fall through to the generated beep.
          }
        }

        await playFallbackNotificationSound()
      }
  }, [createAudioElement, ensureAudioReady, playFallbackNotificationSound])

  const refreshNotifications = useCallback(async () => {
      const result = await apiFetch<AdminOverviewData>(
        '/api/admin/overview',
        {
          method: 'GET',
          cache: 'no-store'
        },
        'Could not load admin overview data.'
      )

      if (!mountedRef.current) {
        return
      }

      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/admin/login?error=unauthorized')
        }

        setSoundStatusMessage(result.message)
        return
      }

      const nextData = result.data

      if (!mountedRef.current) {
        return
      }

      const nextOrderIds = new Set(nextData.orders.map((order) => order.id))
      const nextServiceIds = new Set(nextData.serviceRequests.map((request) => request.id))

      if (!initializedRef.current) {
        seenOrderIdsRef.current = nextOrderIds
        seenServiceRequestIdsRef.current = nextServiceIds
        initializedRef.current = true
        return
      }

      const newOrderNotices = nextData.orders
        .filter((order) => !seenOrderIdsRef.current.has(order.id))
        .map(buildOrderNotice)
        .filter((notice) => !seenNoticeIdsRef.current.has(notice.id))
      const newServiceNotices = nextData.serviceRequests
        .filter((request) => !seenServiceRequestIdsRef.current.has(request.id))
        .map(buildServiceNotice)
        .filter((notice) => !seenNoticeIdsRef.current.has(notice.id))

      seenOrderIdsRef.current = nextOrderIds
      seenServiceRequestIdsRef.current = nextServiceIds

      const nextNotices = [...newServiceNotices, ...newOrderNotices]

      if (nextNotices.length === 0) {
        return
      }

      const persistedNoticeIds = new Set(seenNoticeIdsRef.current)

      for (const notice of nextNotices) {
        persistedNoticeIds.add(notice.id)
      }

      persistSeenNoticeIds(persistedNoticeIds)
      setNotices((current) => [...nextNotices, ...current].slice(0, 4))
      void playNotificationSound()
  }, [playNotificationSound, router])

  useEffect(() => {
    void refreshNotifications()

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refreshNotifications])

  const handleAdminLiveEvent = useCallback((event: LiveEvent) => {
    if (event.type === 'admin.auth.invalid') {
      router.replace('/admin/login?error=unauthorized')
      return
    }

    if (event.type === 'admin.overview.changed') {
      void refreshNotifications()
    }
  }, [refreshNotifications, router])

  useLiveSocket({
    ticketPath: '/api/live/admin-ticket',
    onEvent: handleAdminLiveEvent,
    onUnauthorized: () => router.replace('/admin/login?error=unauthorized')
  })

  function dismissNotice(id: string) {
    setNotices((current) => current.filter((notice) => notice.id !== id))
  }

  function dismissSoundPrompt() {
    stopTestingSound()
    setSoundStatusMessage(null)
    setIsSoundPromptDismissed(true)
    window.sessionStorage.setItem(soundPromptDismissedStorageKey, 'true')
  }

  function stopTestingSound() {
    if (audioElementRef.current) {
      audioElementRef.current.pause()
      audioElementRef.current.currentTime = 0
      audioElementRef.current.loop = false
    }

    setIsTestingSound(false)
  }

  function stopAlertSound() {
    if (audioElementRef.current) {
      audioElementRef.current.pause()
      audioElementRef.current.currentTime = 0
      audioElementRef.current.loop = false
    }
  }

  async function unlockAndTestSound() {
    setSoundStatusMessage(null)

    try {
      await ensureAudioReady()

      if (!audioElementRef.current) {
        audioElementRef.current = createAudioElement(notificationSoundSrc)
      }

      audioElementRef.current.pause()
      audioElementRef.current.currentTime = 0
      audioElementRef.current.loop = true
      await audioElementRef.current.play()
      setIsTestingSound(true)
      setSoundStatusMessage('Testing alert sound. Stop it or confirm that it works.')
    } catch {
      stopTestingSound()
      setIsSoundReady(false)
      setSoundStatusMessage('Browser blocked playback. Tap again after interacting with the page.')
    }
  }

  function confirmSoundReady() {
    stopTestingSound()
    setIsSoundReady(true)
    setIsSoundPromptDismissed(true)
    window.sessionStorage.setItem(soundReadyStorageKey, 'true')
    window.sessionStorage.setItem(soundPromptDismissedStorageKey, 'true')
    setSoundStatusMessage('Alert sound enabled.')
  }

  if (notices.length === 0 && (isSoundReady || isSoundPromptDismissed)) {
    return null
  }

  return (
    <div className="adminNotifierStack" aria-live="polite" aria-atomic="false">
      {!isSoundReady && !isSoundPromptDismissed ? (
        <SectionCard as="article" className="adminAlertPopup" tone="support">
          <SummaryRow>
            <p className="eyebrow">Alert sound</p>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              aria-label="Close alert sound prompt"
              onClick={dismissSoundPrompt}
            >
              Close
            </Button>
          </SummaryRow>
          <h2>Enable notification sound</h2>
          <p>Browsers often require one manual tap before new-order sounds can play automatically.</p>
          <ActionGroup>
            {!isTestingSound ? (
              <Button size="form" className="md:w-auto" type="button" onClick={() => void unlockAndTestSound()}>
                Enable and test sound
              </Button>
            ) : null}
            {isTestingSound ? (
              <Button size="form" className="md:w-auto" type="button" onClick={stopTestingSound}>
                Stop sound
              </Button>
            ) : null}
            {isTestingSound ? (
              <Button
                variant="secondary"
                size="form"
                className="md:w-auto"
                type="button"
                onClick={confirmSoundReady}
              >
                Yes, it works
              </Button>
            ) : null}
          </ActionGroup>
          {soundStatusMessage ? <p className="finePrint">{soundStatusMessage}</p> : null}
        </SectionCard>
      ) : null}

      {notices.map((notice) => (
        <SectionCard as="article" className="adminAlertPopup" key={notice.id} tone="support">
          <p className="eyebrow">{notice.kind === 'order' ? 'New order' : 'Server call'}</p>
          <h2>{notice.title}</h2>
          <p>{notice.message}</p>
          <ActionGroup>
            <Button
              size="form"
              className="md:w-auto"
              type="button"
              onClick={() => {
                stopAlertSound()
                dismissNotice(notice.id)
                router.push('/admin/sessions')
              }}
            >
              Open sessions
            </Button>
            <Button
              variant="secondary"
              size="form"
              className="md:w-auto"
              type="button"
              onClick={() => {
                stopAlertSound()
                dismissNotice(notice.id)
              }}
            >
              Dismiss
            </Button>
          </ActionGroup>
        </SectionCard>
      ))}
    </div>
  )
}

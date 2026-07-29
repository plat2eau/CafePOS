'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AdminNoticeCard } from '@/features/admin-notifier/AdminNoticeCard'
import { useNotificationSound } from '@/features/admin-notifier/useNotificationSound'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'

export default function AdminGlobalNotifier() {
  const pathname = usePathname()
  const router = useRouter()
  const { dismissNotice, notices } = useAdminLiveSync()
  const sound = useNotificationSound()
  const lastNoticeIdsRef = useRef<Set<string>>(new Set())
  const showGoToOrders = pathname !== '/admin/orders'

  useEffect(() => {
    const currentNoticeIds = new Set(notices.map((notice) => notice.id))
    const hasNewNotice = notices.some((notice) => !lastNoticeIdsRef.current.has(notice.id))

    lastNoticeIdsRef.current = currentNoticeIds

    if (hasNewNotice) {
      void sound.playNotificationSound()
    }
  }, [notices, sound])

  function dismissWithSoundStop(id: string) {
    sound.stopAlertSound()
    dismissNotice(id)
  }

  function goToOrders(id: string) {
    dismissWithSoundStop(id)
    router.push('/admin/orders')
  }

  if (notices.length === 0) {
    return null
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex w-[min(420px,calc(100vw-32px))] flex-col gap-3"
      aria-live="polite"
      aria-atomic="false"
    >
      {notices.map((notice) => (
        <AdminNoticeCard
          key={notice.id}
          notice={notice}
          onDismiss={dismissWithSoundStop}
          onGoToOrders={goToOrders}
          showGoToOrders={showGoToOrders}
        />
      ))}
    </div>
  )
}

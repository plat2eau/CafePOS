'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AdminNoticeCard } from '@/features/admin-notifier/AdminNoticeCard'
import { AdminSoundPrompt } from '@/features/admin-notifier/AdminSoundPrompt'
import { useNotificationSound } from '@/features/admin-notifier/useNotificationSound'
import { useAdminLiveSync } from '@/components/AdminLiveSyncProvider'

export default function AdminGlobalNotifier() {
  const router = useRouter()
  const { dismissNotice, notices } = useAdminLiveSync()
  const sound = useNotificationSound()
  const lastNoticeIdsRef = useRef<Set<string>>(new Set())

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

  function openSessions(id: string) {
    dismissWithSoundStop(id)
    router.push('/admin/sessions')
  }

  if (notices.length === 0 && (sound.isSoundReady || sound.isSoundPromptDismissed)) {
    return null
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex w-[min(420px,calc(100vw-32px))] flex-col gap-3"
      aria-live="polite"
      aria-atomic="false"
    >
      {!sound.isSoundReady && !sound.isSoundPromptDismissed ? (
        <AdminSoundPrompt
          isTestingSound={sound.isTestingSound}
          soundStatusMessage={sound.soundStatusMessage}
          onConfirmSoundReady={sound.confirmSoundReady}
          onDismiss={sound.dismissSoundPrompt}
          onStopTestingSound={sound.stopTestingSound}
          onUnlockAndTestSound={() => void sound.unlockAndTestSound()}
        />
      ) : null}

      {notices.map((notice) => (
        <AdminNoticeCard
          key={notice.id}
          notice={notice}
          onDismiss={dismissWithSoundStop}
          onOpenSessions={openSessions}
        />
      ))}
    </div>
  )
}

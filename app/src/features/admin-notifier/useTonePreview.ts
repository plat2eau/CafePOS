import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { getAdminNotificationTone, type AdminNotificationToneId } from '@/lib/admin-notification-preferences'

export function useTonePreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stopPreview = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
    const audio = audioRef.current
    audioRef.current = null
    if (audio) {
      audio.pause()
      audio.currentTime = 0
    }
  }, [])

  useEffect(() => stopPreview, [stopPreview])

  const previewTone = useCallback((toneId: AdminNotificationToneId) => {
    stopPreview()
    const tone = getAdminNotificationTone(toneId)
    const audio = new Audio(tone.source)
    audio.loop = false
    audioRef.current = audio
    // Call play directly from selection to retain the browser's user gesture.
    void audio.play().then(() => {
      if (audioRef.current !== audio) return
      timerRef.current = setTimeout(stopPreview, 3000)
    }).catch(() => {
      if (audioRef.current !== audio) return
      stopPreview()
      toast.error(`Could not preview ${tone.label}. Check the audio link and browser playback permission.`)
    })
  }, [stopPreview])

  return { previewTone, stopPreview }
}

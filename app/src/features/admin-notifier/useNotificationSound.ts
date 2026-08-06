import { useCallback, useEffect, useRef, useState } from 'react'
import {
  newOrderSoundPreferenceEventName,
  newOrderSoundPreferenceStorageKey,
  readNewOrderSoundPreference
} from '@/lib/admin-notification-preferences'

const defaultNotificationSoundSrc = '/soundreality-telephone-ring-129620.mp3'
const notificationSoundSrc =
  process.env.NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH?.trim() || defaultNotificationSoundSrc
const soundPromptDismissedStorageKey = 'cafepos-admin-sound-prompt-dismissed'
const soundReadyStorageKey = 'cafepos-admin-sound-ready'

export function useNotificationSound() {
  const [isNewOrderSoundEnabled, setIsNewOrderSoundEnabled] = useState(true)
  const [isSoundReady, setIsSoundReady] = useState(false)
  const [isTestingSound, setIsTestingSound] = useState(false)
  const [soundStatusMessage, setSoundStatusMessage] = useState<string | null>(null)
  const [isSoundPromptDismissed, setIsSoundPromptDismissed] = useState(false)
  const audioContextRef = useRef<AudioContext | null>(null)
  const audioElementRef = useRef<HTMLAudioElement | null>(null)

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
    setIsNewOrderSoundEnabled(readNewOrderSoundPreference())

    if (window.sessionStorage.getItem(soundReadyStorageKey) === 'true') {
      setIsSoundReady(true)
    }

    if (window.sessionStorage.getItem(soundPromptDismissedStorageKey) === 'true') {
      setIsSoundPromptDismissed(true)
    }
  }, [])

  useEffect(() => {
    function syncPreference() {
      setIsNewOrderSoundEnabled(readNewOrderSoundPreference())
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === newOrderSoundPreferenceStorageKey) {
        syncPreference()
      }
    }

    window.addEventListener(newOrderSoundPreferenceEventName, syncPreference)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener(newOrderSoundPreferenceEventName, syncPreference)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  useEffect(() => {
    function warmUpAudio() {
      if (!isNewOrderSoundEnabled) {
        return
      }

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
  }, [ensureAudioReady, isNewOrderSoundEnabled])

  useEffect(() => {
    if (!isNewOrderSoundEnabled) {
      if (audioElementRef.current) {
        audioElementRef.current.pause()
        audioElementRef.current.currentTime = 0
        audioElementRef.current.loop = false
      }

      setIsTestingSound(false)
    }
  }, [isNewOrderSoundEnabled])

  const playFallbackNotificationSound = useCallback(async () => {
    const context = audioContextRef.current

    if (!context) return

    if (context.state === 'suspended') {
      await context.resume().catch(() => undefined)
    }

    if (context.state !== 'running') return

    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42)
    gain.connect(context.destination)

    for (const tone of [
      { frequency: 880, start: 0, stop: 0.14 },
      { frequency: 1175, start: 0.16, stop: 0.3 }
    ]) {
      const oscillator = context.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(tone.frequency, context.currentTime + tone.start)
      oscillator.connect(gain)
      oscillator.start(context.currentTime + tone.start)
      oscillator.stop(context.currentTime + tone.stop)
    }
  }, [])

  const playNotificationSound = useCallback(async () => {
    if (!isNewOrderSoundEnabled) {
      return
    }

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
          // Fall through to generated beep.
        }
      }

      await playFallbackNotificationSound()
    }
  }, [
    createAudioElement,
    ensureAudioReady,
    isNewOrderSoundEnabled,
    playFallbackNotificationSound
  ])

  function stopTestingSound() {
    stopAlertSound()
    setIsTestingSound(false)
  }

  function stopAlertSound() {
    if (audioElementRef.current) {
      audioElementRef.current.pause()
      audioElementRef.current.currentTime = 0
      audioElementRef.current.loop = false
    }
  }

  function dismissSoundPrompt() {
    stopTestingSound()
    setSoundStatusMessage(null)
    setIsSoundPromptDismissed(true)
    window.sessionStorage.setItem(soundPromptDismissedStorageKey, 'true')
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

  return {
    confirmSoundReady,
    dismissSoundPrompt,
    isSoundPromptDismissed,
    isSoundReady,
    isTestingSound,
    playNotificationSound,
    soundStatusMessage,
    stopAlertSound,
    stopTestingSound,
    unlockAndTestSound
  }
}

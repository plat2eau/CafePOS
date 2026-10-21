import { useCallback, useEffect, useRef, useState } from 'react'
import {
  defaultNewOrderTonePreference,
  getAdminNotificationTone,
  newOrderTonePreferenceEventName,
  newOrderTonePreferenceStorageKey,
  newOrderSoundPreferenceEventName,
  newOrderSoundPreferenceStorageKey,
  readNewOrderSoundPreference,
  readNewOrderTonePreference,
  type AdminNotificationToneId
} from '@/lib/admin-notification-preferences'

const soundPromptDismissedStorageKey = 'cafepos-admin-sound-prompt-dismissed'
const soundReadyStorageKey = 'cafepos-admin-sound-ready'

export function useNotificationSound() {
  const [isNewOrderSoundEnabled, setIsNewOrderSoundEnabled] = useState(true)
  const [selectedToneId, setSelectedToneId] =
    useState<AdminNotificationToneId>(defaultNewOrderTonePreference)
  const [isSoundReady, setIsSoundReady] = useState(false)
  const [isTestingSound, setIsTestingSound] = useState(false)
  const [soundStatusMessage, setSoundStatusMessage] = useState<string | null>(null)
  const [isSoundPromptDismissed, setIsSoundPromptDismissed] = useState(false)
  const audioElementRef = useRef<HTMLAudioElement | null>(null)
  const audioSourceRef = useRef<string | null>(null)

  const createAudioElement = useCallback((src: string) => {
    const audio = new Audio(src)
    audio.preload = 'auto'
    audio.loop = false
    audio.load()
    return audio
  }, [])

  const stopCurrentAudioElement = useCallback(() => {
    if (!audioElementRef.current) return

    audioElementRef.current.pause()
    audioElementRef.current.currentTime = 0
    audioElementRef.current.loop = false
  }, [])

  const setAudioSource = useCallback(
    (src: string) => {
      if (audioElementRef.current && audioSourceRef.current === src) {
        return
      }

      stopCurrentAudioElement()
      audioElementRef.current = createAudioElement(src)
      audioSourceRef.current = src
    },
    [createAudioElement, stopCurrentAudioElement]
  )

  const ensureAudioReady = useCallback(async () => {
    const selectedTone = getAdminNotificationTone(selectedToneId)
    if (selectedTone.source) {
      setAudioSource(selectedTone.source)
    }
  }, [selectedToneId, setAudioSource])

  useEffect(() => {
    setIsNewOrderSoundEnabled(readNewOrderSoundPreference())
    setSelectedToneId(readNewOrderTonePreference())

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
      setSelectedToneId(readNewOrderTonePreference())
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === newOrderSoundPreferenceStorageKey ||
        event.key === newOrderTonePreferenceStorageKey
      ) {
        syncPreference()
      }
    }

    window.addEventListener(newOrderSoundPreferenceEventName, syncPreference)
    window.addEventListener(newOrderTonePreferenceEventName, syncPreference)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener(newOrderSoundPreferenceEventName, syncPreference)
      window.removeEventListener(newOrderTonePreferenceEventName, syncPreference)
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
      stopCurrentAudioElement()
      audioElementRef.current = null
      audioSourceRef.current = null
    }
  }, [ensureAudioReady, isNewOrderSoundEnabled, stopCurrentAudioElement])

  useEffect(() => {
    if (!isNewOrderSoundEnabled) {
      stopCurrentAudioElement()
      setIsTestingSound(false)
    }
  }, [isNewOrderSoundEnabled, stopCurrentAudioElement])

  useEffect(() => {
    stopCurrentAudioElement()
    audioElementRef.current = null
    audioSourceRef.current = null
    setIsTestingSound(false)
  }, [selectedToneId, stopCurrentAudioElement])

  const playNotificationSound = useCallback(async () => {
    if (!isNewOrderSoundEnabled) return

    try {
      await ensureAudioReady()
      const audio = audioElementRef.current
      if (!audio) return
      stopCurrentAudioElement()
      await audio.play()
    } catch {
      setIsSoundReady(false)
      window.sessionStorage.removeItem(soundReadyStorageKey)
      setSoundStatusMessage('Could not play the order notice sound. Check the audio link and browser playback permission.')
    }
  }, [ensureAudioReady, isNewOrderSoundEnabled, stopCurrentAudioElement])

  function stopTestingSound() {
    stopAlertSound()
    setIsTestingSound(false)
  }

  function stopAlertSound() {
    stopCurrentAudioElement()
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
      const selectedTone = getAdminNotificationTone(selectedToneId)

      setAudioSource(selectedTone.source)
      const audio = audioElementRef.current
      if (!audio) throw new Error('Audio is unavailable.')

      stopCurrentAudioElement()
      audio.loop = true
      await audio.play()
      setIsTestingSound(true)
      setSoundStatusMessage(`Testing ${selectedTone.label}. Stop it or confirm that it works.`)
    } catch {
      stopTestingSound()
      setIsSoundReady(false)
      window.sessionStorage.removeItem(soundReadyStorageKey)
      setSoundStatusMessage('Could not play the order notice sound. Check the audio link and browser playback permission.')
    }
  }

  function confirmSoundReady() {
    stopTestingSound()
    setIsSoundReady(true)
    setIsSoundPromptDismissed(true)
    window.sessionStorage.setItem(soundReadyStorageKey, 'true')
    window.sessionStorage.setItem(soundPromptDismissedStorageKey, 'true')
    setSoundStatusMessage('Order notice sound enabled.')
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

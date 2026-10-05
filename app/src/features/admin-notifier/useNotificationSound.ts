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
  type AdminNotificationToneDefinition,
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
  const audioContextRef = useRef<AudioContext | null>(null)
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
    if (!audioContextRef.current) {
      audioContextRef.current = new window.AudioContext()
    }

    await audioContextRef.current.resume().catch(() => undefined)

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
      void audioContextRef.current?.close().catch(() => undefined)
      audioContextRef.current = null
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

  const playGeneratedNotificationTone = useCallback(async (tone: AdminNotificationToneDefinition) => {
    const context = audioContextRef.current

    if (!context) return

    if (context.state === 'suspended') {
      await context.resume().catch(() => undefined)
    }

    if (context.state !== 'running') return

    const startTime = context.currentTime
    const peakAt = startTime + 0.01
    const fadeAt = startTime + Math.max(0.04, tone.durationSeconds - 0.08)
    const endTime = startTime + tone.durationSeconds
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.exponentialRampToValueAtTime(tone.volume, peakAt)
    gain.gain.setValueAtTime(tone.volume, fadeAt)
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime)
    gain.connect(context.destination)

    for (const note of tone.notes) {
      const oscillator = context.createOscillator()
      oscillator.type = tone.waveform
      oscillator.frequency.setValueAtTime(note.frequency, startTime + note.start)
      oscillator.connect(gain)
      oscillator.start(startTime + note.start)
      oscillator.stop(startTime + note.stop)
    }

    window.setTimeout(() => {
      try {
        gain.disconnect()
      } catch {
        // The audio graph may already be closed after navigation or theme reloads.
      }
    }, Math.ceil((tone.durationSeconds + 0.1) * 1000))
  }, [])

  const playNotificationSound = useCallback(async () => {
    if (!isNewOrderSoundEnabled) {
      return
    }

    await ensureAudioReady()
    const selectedTone = getAdminNotificationTone(selectedToneId)

    if (!selectedTone.source) {
      await playGeneratedNotificationTone(selectedTone)
      return
    }

    try {
      setAudioSource(selectedTone.source)
      const audio = audioElementRef.current

      if (!audio) {
        await playGeneratedNotificationTone(selectedTone)
        return
      }

      stopCurrentAudioElement()
      await audio.play()
    } catch {
      if (selectedTone.fallbackSource && selectedTone.fallbackSource !== selectedTone.source) {
        try {
          setAudioSource(selectedTone.fallbackSource)
          const fallbackAudio = audioElementRef.current

          if (!fallbackAudio) {
            await playGeneratedNotificationTone(selectedTone)
            return
          }

          await fallbackAudio.play()
          return
        } catch {
          // Fall through to generated tone.
        }
      }

      await playGeneratedNotificationTone(selectedTone)
    }
  }, [
    ensureAudioReady,
    isNewOrderSoundEnabled,
    playGeneratedNotificationTone,
    selectedToneId,
    setAudioSource,
    stopCurrentAudioElement
  ])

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

      if (!selectedTone.source) {
        await playGeneratedNotificationTone(selectedTone)
        setIsTestingSound(false)
        setIsSoundReady(true)
        window.sessionStorage.setItem(soundReadyStorageKey, 'true')
        setSoundStatusMessage(`${selectedTone.label} tone is ready.`)
        return
      }

      setAudioSource(selectedTone.source)
      const audio = audioElementRef.current

      if (!audio) {
        await playGeneratedNotificationTone(selectedTone)
        setIsTestingSound(false)
        setIsSoundReady(true)
        window.sessionStorage.setItem(soundReadyStorageKey, 'true')
        setSoundStatusMessage(`${selectedTone.label} tone is ready.`)
        return
      }

      stopCurrentAudioElement()
      audio.loop = true
      await audio.play()
      setIsTestingSound(true)
      setSoundStatusMessage(`Testing ${selectedTone.label}. Stop it or confirm that it works.`)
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

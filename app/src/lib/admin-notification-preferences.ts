export const newOrderSoundPreferenceStorageKey = 'cafepos-admin-new-order-sound-enabled'
export const newOrderSoundPreferenceEventName = 'cafepos-admin-new-order-sound-preference'
export const newOrderTonePreferenceStorageKey = 'cafepos-admin-new-order-tone'
export const newOrderTonePreferenceEventName = 'cafepos-admin-new-order-tone-preference'

const defaultOrderNoticeSoundSrc = '/soundreality-telephone-ring-129620.mp3'
const configuredOrderNoticeSoundSrc =
  process.env.NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH?.trim() || defaultOrderNoticeSoundSrc

export type AdminNotificationToneNote = {
  readonly frequency: number
  readonly start: number
  readonly stop: number
}

export type AdminNotificationToneId =
  | 'classic-ring'
  | 'counter-chime'
  | 'soft-bell'
  | 'urgent-pulse'

export type AdminNotificationToneDefinition = {
  readonly id: AdminNotificationToneId
  readonly label: string
  readonly source?: string
  readonly fallbackSource?: string
  readonly waveform: OscillatorType
  readonly volume: number
  readonly durationSeconds: number
  readonly notes: readonly AdminNotificationToneNote[]
}

export const adminNotificationToneOptions: readonly AdminNotificationToneDefinition[] = [
  {
    id: 'classic-ring',
    label: 'Classic ring',
    source: configuredOrderNoticeSoundSrc,
    fallbackSource:
      configuredOrderNoticeSoundSrc === defaultOrderNoticeSoundSrc
        ? undefined
        : defaultOrderNoticeSoundSrc,
    waveform: 'triangle',
    volume: 0.12,
    durationSeconds: 0.42,
    notes: [
      { frequency: 880, start: 0, stop: 0.14 },
      { frequency: 1175, start: 0.16, stop: 0.3 }
    ]
  },
  {
    id: 'counter-chime',
    label: 'Counter chime',
    waveform: 'sine',
    volume: 0.1,
    durationSeconds: 0.52,
    notes: [
      { frequency: 659, start: 0, stop: 0.18 },
      { frequency: 988, start: 0.18, stop: 0.42 }
    ]
  },
  {
    id: 'soft-bell',
    label: 'Soft bell',
    waveform: 'triangle',
    volume: 0.09,
    durationSeconds: 0.62,
    notes: [
      { frequency: 784, start: 0, stop: 0.24 },
      { frequency: 1047, start: 0.08, stop: 0.38 },
      { frequency: 1319, start: 0.2, stop: 0.5 }
    ]
  },
  {
    id: 'urgent-pulse',
    label: 'Urgent pulse',
    waveform: 'square',
    volume: 0.08,
    durationSeconds: 0.56,
    notes: [
      { frequency: 932, start: 0, stop: 0.12 },
      { frequency: 932, start: 0.18, stop: 0.3 },
      { frequency: 1245, start: 0.36, stop: 0.48 }
    ]
  }
]

export const defaultNewOrderTonePreference: AdminNotificationToneId = 'classic-ring'

export function getAdminNotificationTone(toneId: string | null | undefined) {
  return (
    adminNotificationToneOptions.find((tone) => tone.id === toneId) ??
    adminNotificationToneOptions[0]
  )
}

export function readNewOrderSoundPreference() {
  if (typeof window === 'undefined') {
    return true
  }

  return window.localStorage.getItem(newOrderSoundPreferenceStorageKey) !== 'false'
}

export function writeNewOrderSoundPreference(isEnabled: boolean) {
  window.localStorage.setItem(newOrderSoundPreferenceStorageKey, String(isEnabled))
  window.dispatchEvent(
    new CustomEvent(newOrderSoundPreferenceEventName, {
      detail: { isEnabled }
    })
  )
}

export function readNewOrderTonePreference(): AdminNotificationToneId {
  if (typeof window === 'undefined') {
    return defaultNewOrderTonePreference
  }

  return getAdminNotificationTone(
    window.localStorage.getItem(newOrderTonePreferenceStorageKey)
  ).id
}

export function writeNewOrderTonePreference(toneId: AdminNotificationToneId) {
  const tone = getAdminNotificationTone(toneId)

  window.localStorage.setItem(newOrderTonePreferenceStorageKey, tone.id)
  window.dispatchEvent(
    new CustomEvent(newOrderTonePreferenceEventName, {
      detail: { toneId: tone.id }
    })
  )
}

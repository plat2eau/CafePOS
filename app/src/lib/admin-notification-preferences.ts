import { getNewOrderSoundSrc, type NewOrderToneId } from './admin-notification-tones'

export const newOrderSoundPreferenceStorageKey = 'cafepos-admin-new-order-sound-enabled'
export const newOrderSoundPreferenceEventName = 'cafepos-admin-new-order-sound-preference'
export const newOrderTonePreferenceStorageKey = 'cafepos-admin-new-order-tone'
export const newOrderTonePreferenceEventName = 'cafepos-admin-new-order-tone-preference'

export type AdminNotificationToneId =
  | 'classic-ring'
  | 'counter-chime'
  | 'soft-bell'
  | 'urgent-pulse'

export type AdminNotificationToneDefinition = {
  readonly id: AdminNotificationToneId
  readonly label: string
  readonly source: string
}

export const adminNotificationToneOptions: readonly AdminNotificationToneDefinition[] = [
  { id: 'classic-ring', label: 'Classic ring', source: getNewOrderSoundSrc('classic-ring') },
  { id: 'counter-chime', label: 'Counter chime', source: getNewOrderSoundSrc('counter-chime') },
  { id: 'soft-bell', label: 'Soft bell', source: getNewOrderSoundSrc('soft-bell') },
  { id: 'urgent-pulse', label: 'Urgent pulse', source: getNewOrderSoundSrc('urgent-pulse') }
]

export const defaultNewOrderTonePreference: AdminNotificationToneId = 'counter-chime'

export function getAdminNotificationTone(toneId: string | null | undefined) {
  const canonicalId = toneId === 'telephone-ring' ? 'classic-ring' : toneId
  return (
    adminNotificationToneOptions.find((tone) => tone.id === canonicalId) ??
    adminNotificationToneOptions.find((tone) => tone.id === defaultNewOrderTonePreference)!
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

// Compatibility for callers using the hosted tone registry's original IDs.
export function writeNewOrderTone(toneId: NewOrderToneId) {
  writeNewOrderTonePreference(getAdminNotificationTone(toneId).id)
}

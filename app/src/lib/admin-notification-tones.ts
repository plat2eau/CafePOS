export const newOrderToneStorageKey = 'cafepos-admin-new-order-tone'
// Hosted service bell and vintage telephone sounds from Mixkit.
// Source pages: https://mixkit.co/free-sound-effects/bell/ and /telephone/
export const newOrderTones = [
  {
    id: 'counter-chime',
    label: 'Counter chime',
    src: 'https://assets.mixkit.co/active_storage/sfx/931/931-preview.mp3'
  },
  {
    id: 'telephone-ring',
    label: 'Telephone ring',
    src: 'https://assets.mixkit.co/active_storage/sfx/1356/1356-preview.mp3'
  },
  {
    id: 'soft-bell',
    label: 'Soft bell',
    src: 'https://assets.mixkit.co/active_storage/sfx/2344/2344-preview.mp3'
  },
  {
    id: 'urgent-pulse',
    label: 'Urgent pulse',
    src: 'https://assets.mixkit.co/active_storage/sfx/2976/2976-preview.mp3'
  }
] as const

export type NewOrderToneId = typeof newOrderTones[number]['id']
export const defaultNewOrderToneId: NewOrderToneId = 'counter-chime'

export function resolveNewOrderTone(value: string | null) {
  const toneId = value === 'classic-ring' ? 'telephone-ring' : value
  return newOrderTones.find((tone) => tone.id === toneId) ?? newOrderTones[0]
}

export function readNewOrderTone() {
  return resolveNewOrderTone(
    typeof window === 'undefined' ? null : window.localStorage.getItem(newOrderToneStorageKey)
  )
}

export function getNewOrderSoundSrc(toneId: string | null, override?: string) {
  return override?.trim() || resolveNewOrderTone(toneId).src
}

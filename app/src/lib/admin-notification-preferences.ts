export const newOrderSoundPreferenceStorageKey = 'cafepos-admin-new-order-sound-enabled'
export const newOrderSoundPreferenceEventName = 'cafepos-admin-new-order-sound-preference'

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

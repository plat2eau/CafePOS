import { describe, expect, test } from 'vitest'
import { adminNotificationToneOptions, defaultNewOrderTonePreference, getAdminNotificationTone } from '@/lib/admin-notification-preferences'
import { getNewOrderSoundSrc, resolveNewOrderTone } from '@/lib/admin-notification-tones'

describe('new order tones', () => {
  test('defaults missing and obsolete saved tones to counter chime', () => {
    expect(resolveNewOrderTone(null).id).toBe('counter-chime')
    expect(resolveNewOrderTone('unknown').id).toBe('counter-chime')
    expect(getNewOrderSoundSrc(null)).toBe('https://assets.mixkit.co/active_storage/sfx/931/931-preview.mp3')
  })

  test('all built-in tones use hosted HTTPS audio', () => {
    for (const id of ['counter-chime', 'telephone-ring', 'classic-ring', 'soft-bell', 'urgent-pulse']) {
      const url = new URL(getNewOrderSoundSrc(id))
      expect(url.protocol).toBe('https:')
      expect(url.pathname).toMatch(/\.mp3$/)
    }
  })

  test('retains a saved telephone ring choice', () => {
    expect(getNewOrderSoundSrc('telephone-ring')).toBe('https://assets.mixkit.co/active_storage/sfx/1356/1356-preview.mp3')
  })

  test('incoming tone options preserve hosted audio and the counter-chime default', () => {
    expect(defaultNewOrderTonePreference).toBe('counter-chime')
    expect(getAdminNotificationTone(null).id).toBe('counter-chime')
    expect(getAdminNotificationTone('telephone-ring').id).toBe('classic-ring')
    expect(resolveNewOrderTone('classic-ring').id).toBe('telephone-ring')
    expect(adminNotificationToneOptions.map((tone) => tone.id)).toEqual([
      'classic-ring', 'counter-chime', 'soft-bell', 'urgent-pulse'
    ])
    for (const tone of adminNotificationToneOptions) {
      expect(tone.source).toMatch(/^https:\/\//)
    }
  })

  test('deployment override takes precedence; blank override uses the saved tone', () => {
    expect(getNewOrderSoundSrc('telephone-ring', ' https://cdn.example.com/custom.mp3 ')).toBe('https://cdn.example.com/custom.mp3')
    expect(getNewOrderSoundSrc('telephone-ring', ' ')).toBe('https://assets.mixkit.co/active_storage/sfx/1356/1356-preview.mp3')
  })
})

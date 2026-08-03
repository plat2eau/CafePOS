'use client'

import type { MediaManager } from '@/lib/media/media-types'
export type { MediaContext, MediaManager, MediaPurpose, MediaSaveResult } from '@/lib/media/media-types'

function assertSupportedUrl(url: string) {
  const trimmed = url.trim()

  if (!trimmed) {
    throw new Error('Enter an image URL.')
  }

  if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }

  throw new Error('Use an https://, http://, or app-relative image URL.')
}

export const mediaManager: MediaManager = {
  async saveFromFile({ context, file }) {
    const formData = new FormData()

    formData.set('cafeId', context.cafeId ?? '')
    formData.set('menuItemId', context.menuItemId ?? '')
    formData.set('purpose', context.purpose)
    formData.set('userId', context.userId ?? '')
    formData.set('file', file)

    const response = await fetch('/api/admin/media/images', {
      body: formData,
      method: 'POST'
    })
    const payload = (await response.json().catch(() => null)) as
      | {
          image?: {
            path?: string
            url?: string
          }
        }
      | {
          message?: string
          error?: {
            message?: string
          }
        }
      | null

    if (!response.ok) {
      throw new Error(
        payload && 'message' in payload && payload.message
          ? payload.message
          : payload && 'error' in payload && payload.error?.message
          ? payload.error.message
          : 'Image could not be uploaded.'
      )
    }

    if (!payload || !('image' in payload) || !payload.image?.url) {
      throw new Error('Image upload returned an invalid response.')
    }

    return {
      mediaId: payload.image.path,
      temporary: false,
      url: payload.image.url
    }
  },
  async saveFromUrl({ url }) {
    return {
      temporary: false,
      url: assertSupportedUrl(url)
    }
  }
}

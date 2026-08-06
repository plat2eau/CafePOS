export type MediaPurpose = 'admin-profile-photo' | 'cafe-logo' | 'menu-item-image'

export type MediaContext = {
  cafeId?: string
  menuItemId?: string
  purpose: MediaPurpose
  userId?: string
}

export type MediaSaveResult = {
  mediaId?: string
  previewUrl?: string
  temporary: boolean
  url: string
}

export type MediaManager = {
  saveFromFile(input: { context: MediaContext; file: File }): Promise<MediaSaveResult>
  saveFromUrl(input: { context: MediaContext; url: string }): Promise<MediaSaveResult>
}

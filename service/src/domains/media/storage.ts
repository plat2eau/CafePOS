import { createClient } from '@supabase/supabase-js'
import type { WebSocketLikeConstructor } from '@supabase/realtime-js'
import WebSocket from 'ws'
import type { ServiceConfig } from '../../infra/config/env.js'

export type MediaPurpose = 'admin-profile-photo' | 'cafe-logo' | 'menu-item-image'

export type MediaStorageContext = {
  cafeId?: string
  menuItemId?: string
  purpose: MediaPurpose
  userId?: string
}

const supportedUploadTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp']
])
const websocketTransport = WebSocket as unknown as WebSocketLikeConstructor

export class MediaStorageConfigurationError extends Error {}

export class MediaUploadValidationError extends Error {}

function getSupabaseClient(config: ServiceConfig) {
  if (!config.SUPABASE_URL || !config.SUPABASE_SECRET_KEY) {
    throw new MediaStorageConfigurationError('Supabase server upload is not configured.')
  }

  return createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false
    },
    realtime: {
      transport: websocketTransport
    }
  })
}

function getUploadExtension(mimeType: string) {
  const extension = supportedUploadTypes.get(mimeType)

  if (!extension) {
    throw new MediaUploadValidationError('Choose a JPG, PNG, or WebP image.')
  }

  return extension
}

function toSafeFilename(fileName: string) {
  return fileName.trim().toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '') || 'image'
}

function getPurposeFolder(context: MediaStorageContext) {
  const folders: Record<MediaPurpose, string> = {
    'admin-profile-photo': `admin-users/${context.userId}/profile-photos`,
    'cafe-logo': `cafes/${context.cafeId}/branding/logos`,
    'menu-item-image': `cafes/${context.cafeId}/menu-items/${context.menuItemId ?? 'unassigned'}/images`
  }

  return folders[context.purpose]
}

export async function uploadMediaImage({
  config,
  context,
  file
}: {
  config: ServiceConfig
  context: MediaStorageContext
  file: {
    buffer: Buffer
    filename: string
    mimeType: string
  }
}) {
  const supabase = getSupabaseClient(config)
  const extension = getUploadExtension(file.mimeType)
  const safeOriginalName = toSafeFilename(file.filename).replace(/\.[^.]+$/, '')
  const filePath = `${getPurposeFolder(context)}/${crypto.randomUUID()}-${safeOriginalName}.${extension}`
  const { data, error } = await supabase.storage
    .from(config.SUPABASE_MEDIA_BUCKET)
    .upload(filePath, file.buffer, {
      cacheControl: '3600',
      contentType: file.mimeType,
      upsert: false
    })

  if (error) {
    throw new Error(error.message)
  }

  const {
    data: { publicUrl }
  } = supabase.storage.from(config.SUPABASE_MEDIA_BUCKET).getPublicUrl(data.path)

  return {
    path: data.path,
    url: publicUrl
  }
}

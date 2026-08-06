import type { MultipartFile } from '@fastify/multipart'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { createRequireAdmin } from '../../infra/http/admin-auth.js'
import type { Database } from '../../infra/postgres/pool.js'
import type { ServiceConfig } from '../../infra/config/env.js'
import {
  MediaStorageConfigurationError,
  MediaUploadValidationError,
  type MediaPurpose,
  type MediaStorageContext,
  uploadMediaImage
} from './storage.js'

type MediaRoutesOptions = {
  config: ServiceConfig
  database: Database
}

const maxImageUploadBytes = 5 * 1024 * 1024
const supportedPurposes = new Set<MediaPurpose>([
  'admin-profile-photo',
  'cafe-logo',
  'menu-item-image'
])

function sendError(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.status(status).send({
    code,
    message,
    ok: false
  })
}

function getFieldValue(file: MultipartFile, name: string) {
  const field = file.fields[name]
  const candidate = Array.isArray(field) ? field[0] : field
  const value = candidate && 'value' in candidate ? candidate.value : null

  return typeof value === 'string' ? value.trim() : ''
}

function getContext(file: MultipartFile): MediaStorageContext | null {
  const purpose = getFieldValue(file, 'purpose') as MediaPurpose

  if (!supportedPurposes.has(purpose)) {
    return null
  }

  return {
    cafeId: getFieldValue(file, 'cafeId') || undefined,
    menuItemId: getFieldValue(file, 'menuItemId') || undefined,
    purpose,
    userId: getFieldValue(file, 'userId') || undefined
  }
}

export async function registerMediaRoutes(
  app: FastifyInstance,
  options: MediaRoutesOptions
): Promise<void> {
  const requireAdmin = createRequireAdmin(options.database)

  app.post('/admin/media/images', { preHandler: requireAdmin }, async (request, reply) => {
    const file = await request.file()

    if (!file) {
      return sendError(reply, 400, 'image_required', 'Choose an image file.')
    }

    const context = getContext(file)

    if (!context) {
      return sendError(reply, 400, 'invalid_media_purpose', 'Invalid image upload purpose.')
    }

    if (context.purpose === 'admin-profile-photo') {
      context.userId = request.admin?.userId
    } else {
      if (!request.cafe) {
        return sendError(reply, 400, 'active_cafe_required', 'Active cafe selection is required.')
      }

      if (request.cafe.role === 'staff') {
        return sendError(reply, 403, 'forbidden', 'Only owners and admins can upload cafe images.')
      }

      context.cafeId = request.cafe.cafeId
    }

    try {
      const buffer = await file.toBuffer()

      if (buffer.byteLength > maxImageUploadBytes) {
        return sendError(reply, 400, 'image_too_large', 'Choose an image smaller than 5 MB.')
      }

      const image = await uploadMediaImage({
        config: options.config,
        context,
        file: {
          buffer,
          filename: file.filename,
          mimeType: file.mimetype
        }
      })

      return {
        image,
        ok: true
      }
    } catch (error) {
      if (error instanceof MediaUploadValidationError) {
        return sendError(reply, 400, 'invalid_image_type', error.message)
      }

      if (error instanceof MediaStorageConfigurationError) {
        request.log.error({ error }, 'media storage is not configured')
        return sendError(reply, 500, 'media_storage_not_configured', error.message)
      }

      request.log.error({ error }, 'media upload failed')
      return sendError(
        reply,
        502,
        'image_upload_failed',
        error instanceof Error ? error.message : 'Image could not be uploaded.'
      )
    }
  })
}

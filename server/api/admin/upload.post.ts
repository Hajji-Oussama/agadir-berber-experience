import type { H3Event } from 'h3'
import { requireAdminSession } from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { getAdminMediaAdapter } from '../../utils/admin/media'
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  ALLOWED_UPLOAD_MIMES,
  MAX_UPLOAD_BYTES,
  detectImageMagicBytes,
  extensionOf,
  mimeForDetectedFormat,
} from '../../utils/admin/mediaName'
import { normalizeImageFolderKey } from '../../utils/admin/pathGuard'

function errorResponse(event: H3Event, statusCode: number, code: string, message: string) {
  setResponseStatus(event, statusCode)
  return { success: false, error: { code, message } }
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const form = await readMultipartFormData(event)
    if (!form || form.length === 0) {
      return errorResponse(event, 400, 'MISSING_FILE', 'No multipart file payload received.')
    }

    const fieldValue = (name: string): string | undefined => {
      const part = form.find((p) => p.name === name && p.data != null && !p.filename)
      if (!part) return undefined
      return Buffer.isBuffer(part.data) ? part.data.toString('utf8') : String(part.data)
    }

    const destination = normalizeImageFolderKey(
      fieldValue('destination') ?? getQuery(event)?.destination
    )

    const filePart = form.find((p) => p.name === 'file' && p.data != null && p.filename)
    if (!filePart || !filePart.data || (filePart.data as Buffer).length === 0) {
      return errorResponse(event, 400, 'MISSING_FILE', 'Multipart field "file" is required.')
    }

    const bytes = Buffer.isBuffer(filePart.data)
      ? filePart.data
      : Buffer.from(filePart.data as Uint8Array)

    if (bytes.length > MAX_UPLOAD_BYTES) {
      return errorResponse(
        event,
        413,
        'FILE_TOO_LARGE',
        `Image exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MiB upload limit.`
      )
    }

    const rawMime = (filePart.type ?? '').toLowerCase().split(';')[0].trim()
    if (rawMime !== '' && !ALLOWED_UPLOAD_MIMES.includes(rawMime)) {
      return errorResponse(
        event,
        415,
        'UNSUPPORTED_TYPE',
        'Only image uploads are accepted (webp, jpg, png, avif). SVG and script files are rejected.'
      )
    }

    const originalName = filePart.filename ?? 'image.webp'
    const ext = extensionOf(originalName)
    if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
      return errorResponse(
        event,
        415,
        'UNSUPPORTED_TYPE',
        'File extension must be strictly one of: webp, jpg, jpeg, png, avif.'
      )
    }

    // Binary magic-byte signature validation prevents spoofed .svg / .html / .js payloads.
    const detectedFormat = detectImageMagicBytes(bytes)
    if (!detectedFormat) {
      return errorResponse(
        event,
        415,
        'INVALID_IMAGE_BYTES',
        'Unrecognized or unsafe image binary signature. Upload a genuine WebP, JPEG, PNG, or AVIF image.'
      )
    }

    const suggested = fieldValue('filename') ?? fieldValue('name') ?? ''
    const adapter = getAdminMediaAdapter(event)

    const uploaded = await adapter.upload({
      bytes,
      mime: mimeForDetectedFormat(detectedFormat),
      detectedFormat,
      originalName,
      suggestedName: suggested,
      destination,
    })

    return {
      success: true,
      ...uploaded,
    }
  } catch (err) {
    return sendAdminError(event, err, 'upload.post')
  }
})

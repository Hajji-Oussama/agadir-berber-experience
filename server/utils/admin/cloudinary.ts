import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { createLogger } from '../../../utils/logger'
import { ALLOWED_UPLOAD_MIMES, MAX_UPLOAD_BYTES, sanitizeImageBasename } from './mediaName'
import { readServerEnv } from './serverEnv'
import { createStorageError } from './storage/types'

export type CloudinaryFolderKey = 'blog' | 'experiences' | 'shop'

export const CLOUDINARY_FOLDERS: Record<CloudinaryFolderKey, string> = {
  blog: 'agadir-berber/blog',
  experiences: 'agadir-berber/experiences',
  shop: 'agadir-berber/shop',
}

export const ALLOWED_CLOUDINARY_FOLDER_KEYS: readonly CloudinaryFolderKey[] = [
  'blog',
  'experiences',
  'shop',
] as const

export interface CloudinaryConfig {
  configured: boolean
  cloudName: string
  apiKey: string
  apiSecret: string
}

export interface CloudinaryUploadResult {
  url: string
  publicId: string
  filename: string
  folder: string
  destination: CloudinaryFolderKey
  width?: number
  height?: number
  bytes: number
  format?: string
}

export interface CloudinaryMediaItem {
  filename: string
  url: string
  publicId: string
  folder: string
  destination: CloudinaryFolderKey
  width?: number
  height?: number
  bytes?: number
  format?: string
  createdAt?: string
  isLocal: false
}

const UPLOAD_TIMEOUT_MS = 25_000
const log = createLogger('admin/cloudinary')

export function resolveCloudinaryConfig(event?: H3Event): CloudinaryConfig {
  const cloudName = readServerEnv(event, 'cloudinaryCloudName', 'CLOUDINARY_CLOUD_NAME')
  const apiKey = readServerEnv(event, 'cloudinaryApiKey', 'CLOUDINARY_API_KEY')
  const apiSecret = readServerEnv(event, 'cloudinaryApiSecret', 'CLOUDINARY_API_SECRET')
  return {
    configured: Boolean(cloudName && apiKey && apiSecret),
    cloudName,
    apiKey,
    apiSecret,
  }
}

export function isCloudinaryConfigured(event?: H3Event): boolean {
  return resolveCloudinaryConfig(event).configured
}

export function normalizeCloudinaryFolderKey(raw: unknown): CloudinaryFolderKey {
  if (raw == null || raw === '') return 'experiences'
  if (raw === 'blog' || raw === 'experiences' || raw === 'shop') return raw
  throw createStorageError(
    400,
    'INVALID_DESTINATION',
    'Destination must be strictly one of: blog, experiences, shop.'
  )
}

export function folderPathFor(key: CloudinaryFolderKey): string {
  return CLOUDINARY_FOLDERS[key]
}

export function destinationFromFolderPath(folderPath: string): CloudinaryFolderKey {
  if (folderPath.startsWith(CLOUDINARY_FOLDERS.blog)) return 'blog'
  if (folderPath.startsWith(CLOUDINARY_FOLDERS.shop)) return 'shop'
  return 'experiences'
}

/** Insert `f_auto,q_auto` directly after `/image/upload/` if absent. */
export function optimizeCloudinaryUrl(url: string): string {
  if (!url || !url.includes('/image/upload/')) return url
  if (url.includes('/image/upload/f_auto,q_auto')) return url
  return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/')
}

/**
 * Compute Cloudinary SHA-1 signature: sort non-empty signed parameters
 * alphabetically (`k=v` joined by `&`), append API secret directly, hash UTF-8.
 */
export function buildCloudinarySignature(
  params: Record<string, string | number | boolean | undefined>,
  apiSecret: string
): string {
  const canonical = Object.entries(params)
    .filter(
      ([key, value]) =>
        key !== 'file' &&
        key !== 'api_key' &&
        key !== 'resource_type' &&
        key !== 'signature' &&
        value !== undefined &&
        value !== null &&
        String(value) !== ''
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&')

  return createHash('sha1').update(`${canonical}${apiSecret}`, 'utf8').digest('hex')
}

export async function uploadToCloudinary(
  input: {
    bytes: Buffer
    mime: string
    originalName: string
    suggestedName?: string
    destination: CloudinaryFolderKey
  },
  event?: H3Event
): Promise<CloudinaryUploadResult> {
  const cfg = resolveCloudinaryConfig(event)
  if (!cfg.configured) {
    throw createStorageError(
      503,
      'CLOUDINARY_NOT_CONFIGURED',
      'Cloudinary credentials are not configured on the server.'
    )
  }

  if (input.bytes.length === 0) {
    throw createStorageError(400, 'MISSING_FILE', 'Image file buffer is empty.')
  }
  if (input.bytes.length > MAX_UPLOAD_BYTES) {
    throw createStorageError(
      413,
      'FILE_TOO_LARGE',
      `Image exceeds the ${MAX_UPLOAD_BYTES / (1024 * 1024)} MiB upload limit.`
    )
  }
  if (input.mime && !ALLOWED_UPLOAD_MIMES.includes(input.mime)) {
    throw createStorageError(
      415,
      'UNSUPPORTED_TYPE',
      'Only image uploads are accepted (webp, jpg, png, gif, avif).'
    )
  }

  const baseName = sanitizeImageBasename(
    input.suggestedName?.trim() ? input.suggestedName : input.originalName
  )
  const folder = folderPathFor(input.destination)
  const timestamp = Math.floor(Date.now() / 1000)
  const uniqueSuffix = Date.now().toString(36).slice(-4)
  const publicId = `${baseName}-${uniqueSuffix}`

  const signedParams = {
    folder,
    public_id: publicId,
    timestamp,
  }
  const signature = buildCloudinarySignature(signedParams, cfg.apiSecret)

  const form = new FormData()
  const mimeType = input.mime || 'image/webp'
  form.append('file', new Blob([new Uint8Array(input.bytes)], { type: mimeType }), input.originalName)
  form.append('api_key', cfg.apiKey)
  form.append('timestamp', String(timestamp))
  form.append('folder', folder)
  form.append('public_id', publicId)
  form.append('signature', signature)

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS)

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    })

    const data = (await res.json().catch(() => ({}))) as {
      secure_url?: string
      public_id?: string
      width?: number
      height?: number
      bytes?: number
      format?: string
      error?: { message?: string }
    }

    if (!res.ok || !data?.secure_url) {
      const msg = data?.error?.message || `Cloudinary upload failed (${res.status}).`
      log.warn('uploadToCloudinary', msg, { status: res.status, folder })
      throw createStorageError(res.status >= 500 ? 502 : res.status || 502, 'CLOUDINARY_UPLOAD_FAILED', msg)
    }

    const optimizedUrl = optimizeCloudinaryUrl(data.secure_url)
    const leaf = (data.public_id || publicId).split('/').pop() || publicId
    const ext = data.format || 'webp'

    return {
      url: optimizedUrl,
      publicId: data.public_id || `${folder}/${publicId}`,
      filename: `${leaf}.${ext}`,
      folder,
      destination: input.destination,
      width: data.width,
      height: data.height,
      bytes: data.bytes ?? input.bytes.length,
      format: data.format,
    }
  } catch (err) {
    if ((err as { statusCode?: number })?.statusCode) throw err
    if ((err as Error)?.name === 'AbortError') {
      throw createStorageError(504, 'CLOUDINARY_TIMEOUT', 'Cloudinary upload timed out.')
    }
    log.error('uploadToCloudinary', 'Network error uploading to Cloudinary', err, { folder })
    throw createStorageError(502, 'CLOUDINARY_NETWORK_ERROR', 'Unable to reach Cloudinary.')
  } finally {
    clearTimeout(timer)
  }
}

export async function listCloudinaryMedia(
  folderFilter: CloudinaryFolderKey | 'all' = 'all',
  event?: H3Event
): Promise<CloudinaryMediaItem[]> {
  const cfg = resolveCloudinaryConfig(event)
  if (!cfg.configured) return []

  const prefix =
    folderFilter === 'all' ? 'agadir-berber/' : `${folderPathFor(folderFilter)}/`
  const authHeader = `Basic ${Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`, 'utf8').toString('base64')}`
  const endpoint =
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}` +
    `/resources/image/upload?prefix=${encodeURIComponent(prefix)}&max_results=100`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS)

  try {
    const res = await fetch(endpoint, {
      headers: { Authorization: authHeader },
      signal: controller.signal,
    })
    if (!res.ok) {
      log.warn('listCloudinaryMedia', 'Cloudinary list API failed; continuing with fallback', {
        status: res.status,
        prefix,
      })
      return []
    }
    const payload = (await res.json()) as {
      resources?: Array<{
        public_id: string
        secure_url?: string
        format?: string
        width?: number
        height?: number
        bytes?: number
        created_at?: string
        asset_folder?: string
      }>
    }

    const resources = Array.isArray(payload?.resources) ? payload.resources : []
    return resources
      .filter((r) => Boolean(r.secure_url))
      .map((r) => {
        const publicId = r.public_id || ''
        const lastSlash = publicId.lastIndexOf('/')
        const folder =
          r.asset_folder ||
          (lastSlash > 0 ? publicId.slice(0, lastSlash) : 'agadir-berber/experiences')
        const stem = lastSlash >= 0 ? publicId.slice(lastSlash + 1) : publicId
        const filename = r.format ? `${stem}.${r.format}` : stem
        return {
          filename,
          url: optimizeCloudinaryUrl(r.secure_url!),
          publicId,
          folder,
          destination: destinationFromFolderPath(folder),
          width: r.width,
          height: r.height,
          bytes: r.bytes,
          format: r.format,
          createdAt: r.created_at,
          isLocal: false as const,
        }
      })
  } catch (err) {
    log.warn('listCloudinaryMedia', 'Could not list Cloudinary folder', {
      reason: err instanceof Error ? err.message : String(err),
    })
    return []
  } finally {
    clearTimeout(timer)
  }
}

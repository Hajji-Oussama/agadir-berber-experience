import type { DetectedImageFormat } from '../mediaName'
import type { ImageFolderKey } from '../pathGuard'

/**
 * Supported media adapter modes.
 * Note: 'r2' (Cloudflare R2) is reserved as a pluggable adapter slot for
 * Phase 4 (Shop & video assets) without changing API routes or UI contracts.
 */
export type MediaBackendMode = 'github' | 'local' | 'cloudinary'

export interface MediaItem {
  filename: string
  /** Canonical public URL inserted into markdown/frontmatter (`/images/...` or external CDN). */
  url: string
  /**
   * Optional immediate preview URL used in `/admin` (e.g. GitHub `download_url`)
   * so newly committed images render cleanly while Vercel finishes rebuilding (~60s).
   */
  previewUrl?: string
  pendingRebuild?: boolean
  isLocal: boolean
  storage: MediaBackendMode
  destination?: ImageFolderKey
  folder?: string
  sha?: string
  bytes?: number
  width?: number
  height?: number
}

export interface MediaUploadInput {
  bytes: Buffer
  mime: string
  detectedFormat: DetectedImageFormat
  originalName: string
  suggestedName?: string
  destination: ImageFolderKey
}

export interface MediaUploadOutput {
  url: string
  previewUrl?: string
  repoPath?: string
  filename: string
  destination: ImageFolderKey
  folder: string
  bytes: number
  storage: MediaBackendMode
  commitSha?: string
  shortSha?: string
  commitUrl?: string
  pendingRebuild?: boolean
  width?: number
  height?: number
  publicId?: string
}

export interface MediaHealthStatus {
  mode: MediaBackendMode
  label: string
  configured: boolean
  cloudinaryConfigured: boolean
  cloudName?: string
  repo?: string
  branch?: string
  maxUploadBytes: number
  r2Ready: boolean
  folders: Array<{
    key: ImageFolderKey
    localPath: string
    cloudinaryFolder: string
  }>
}

export interface AdminMediaAdapter {
  readonly mode: MediaBackendMode
  upload(input: MediaUploadInput): Promise<MediaUploadOutput>
  list(folderFilter: ImageFolderKey | 'all'): Promise<MediaItem[]>
}

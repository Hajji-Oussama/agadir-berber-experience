import type { H3Event } from 'h3'
import { CLOUDINARY_FOLDERS, resolveCloudinaryConfig } from '../cloudinary'
import { MAX_UPLOAD_BYTES } from '../mediaName'
import { ALLOWED_IMAGE_FOLDERS } from '../pathGuard'
import { resolveStorageEnv, selectStorageMode } from '../storage'
import { createStorageError } from '../storage/types'
import { createCloudinaryMediaAdapter } from './cloudinaryMediaAdapter'
import { createGitHubMediaAdapter } from './githubMediaAdapter'
import { createLocalMediaAdapter } from './localMediaAdapter'
import type { AdminMediaAdapter, MediaBackendMode, MediaHealthStatus } from './types'

export type * from './types'

/**
 * Resolve the active Admin Media Adapter in priority order:
 * 1. Optional Cloudinary CDN (strictly ONLY if all CLOUDINARY_* vars are set)
 * 2. GitHub Media Adapter (zero-cost default on Vercel / GitHub storage mode)
 * 3. Local Media Adapter (`public/images/` on local dev disk)
 *
 * Extension Slot (Phase 4 — Shop & Video):
 * When `R2_BUCKET` / `R2_ACCESS_KEY_ID` are added later, plug `createR2MediaAdapter`
 * cleanly here with zero changes to upload endpoints or Studio UI components.
 */
export function resolveMediaBackendMode(event?: H3Event): MediaBackendMode {
  if (resolveCloudinaryConfig(event).configured) {
    return 'cloudinary'
  }
  const env = resolveStorageEnv(event)
  return selectStorageMode(env) === 'github' ? 'github' : 'local'
}

export function getAdminMediaAdapter(event?: H3Event): AdminMediaAdapter {
  const cloudinaryCfg = resolveCloudinaryConfig(event)
  if (cloudinaryCfg.configured) {
    return createCloudinaryMediaAdapter(event)
  }

  const env = resolveStorageEnv(event)
  if (selectStorageMode(env) === 'github') {
    if (!env.token || !env.repo) {
      throw createStorageError(
        503,
        'GITHUB_NOT_CONFIGURED',
        'GitHub Media mode is active, but GITHUB_TOKEN or GITHUB_REPO is missing.'
      )
    }
    return createGitHubMediaAdapter({
      token: env.token,
      repo: env.repo,
      branch: env.branch,
    })
  }

  return createLocalMediaAdapter()
}

export function getMediaHealthStatus(event?: H3Event): MediaHealthStatus {
  const cloudinaryCfg = resolveCloudinaryConfig(event)
  const storageEnv = resolveStorageEnv(event)
  const mode = resolveMediaBackendMode(event)

  const label =
    mode === 'cloudinary'
      ? 'Cloudinary (Optional)'
      : mode === 'github'
        ? 'GitHub Media (Free WebP)'
        : 'Local Media'

  const configured =
    mode === 'cloudinary'
      ? cloudinaryCfg.configured
      : mode === 'github'
        ? Boolean(storageEnv.token && storageEnv.repo)
        : true

  return {
    mode,
    label,
    configured,
    cloudinaryConfigured: cloudinaryCfg.configured,
    cloudName: cloudinaryCfg.configured ? cloudinaryCfg.cloudName : undefined,
    repo: mode === 'github' && storageEnv.repo ? storageEnv.repo : undefined,
    branch: mode === 'github' ? storageEnv.branch || 'main' : undefined,
    maxUploadBytes: MAX_UPLOAD_BYTES,
    r2Ready: true,
    folders: ALLOWED_IMAGE_FOLDERS.map((key) => ({
      key,
      localPath: `public/images/${key}/`,
      cloudinaryFolder: CLOUDINARY_FOLDERS[key],
    })),
  }
}

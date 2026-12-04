import {
  hasExplicitSessionSecret,
  isStudioPasswordConfigured,
  requireAdminSession,
} from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { getMediaHealthStatus } from '../../utils/admin/media'
import { getAdminStorage, resolveStorageEnv, selectStorageMode } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const env = resolveStorageEnv(event)
    const selectedMode = selectStorageMode(env)

    let storageHealth
    try {
      const storage = getAdminStorage(event)
      storageHealth = await storage.getHealth()
    } catch (err) {
      storageHealth = {
        mode: selectedMode,
        reachable: false,
        branch: env.branch || 'main',
        repo: env.repo || undefined,
        warning: err instanceof Error ? err.message : 'Storage adapter unavailable.',
      }
    }

    const mediaHealth = getMediaHealthStatus(event)

    return {
      success: true,
      data: {
        storage: {
          mode: storageHealth.mode,
          requestedMode: env.requestedMode,
          reachable: storageHealth.reachable,
          repo: storageHealth.repo,
          branch: storageHealth.branch,
          lastCommit: storageHealth.lastCommit,
          warning: storageHealth.warning,
        },
        media: {
          mode: mediaHealth.mode,
          label: mediaHealth.label,
          configured: mediaHealth.configured,
          cloudinaryConfigured: mediaHealth.cloudinaryConfigured,
          cloudName: mediaHealth.cloudName,
          maxUploadBytes: mediaHealth.maxUploadBytes,
          r2Ready: mediaHealth.r2Ready,
          folders: mediaHealth.folders,
        },
        // Kept for backward compatibility with older diagnostics callers.
        cloudinary: {
          configured: mediaHealth.cloudinaryConfigured,
          mode: mediaHealth.mode,
          label: mediaHealth.label,
          cloudName: mediaHealth.cloudName,
          folders: mediaHealth.folders,
        },
        auth: {
          passwordConfigured: isStudioPasswordConfigured(event),
          sessionSecretExplicit: hasExplicitSessionSecret(event),
        },
        runtime: {
          isVercel: env.isVercel,
          nodeEnv: process.env.NODE_ENV || 'development',
        },
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'health.get')
  }
})

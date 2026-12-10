import { requireAdminSession } from '../../utils/admin/auth'
import { validateDataConfigPayload } from '../../utils/admin/configValidator'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import {
  ALLOWED_DATA_CONFIG_KEYS,
  repoRelativeDataPath,
  type AdminDataConfigKey,
} from '../../utils/admin/pathGuard'
import { getAdminStorage, type CommitFileChange } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const body = await readBody<{
      currencyConfig?: unknown
      siteConfig?: unknown
      categoriesConfig?: unknown
      seoConfig?: unknown
      shas?: Partial<Record<AdminDataConfigKey, unknown>>
      publishNow?: unknown
      commitNote?: unknown
    }>(event)

    const changes: CommitFileChange[] = []
    const updated: Record<string, unknown> = {}

    for (const key of ALLOWED_DATA_CONFIG_KEYS) {
      const payload = body?.[key]
      if (payload === undefined) continue

      const check = validateDataConfigPayload(key, payload)
      if (!check.isValid) {
        setResponseStatus(event, 400)
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: check.errors.join(' '),
            details: check.errors,
          },
        }
      }

      updated[key] = check.normalized
      const sha = body?.shas?.[key]
      changes.push({
        path: repoRelativeDataPath(key),
        content: `${JSON.stringify(check.normalized, null, 2)}\n`,
        action: 'upsert',
        ...(typeof sha === 'string' && sha ? { baseSha: sha } : {}),
      })
    }

    if (changes.length === 0) {
      setResponseStatus(event, 400)
      return {
        success: false,
        error: {
          code: 'NO_CHANGES',
          message:
            'Provide currencyConfig, siteConfig, categoriesConfig, and/or seoConfig to save.',
        },
      }
    }

    const storage = getAdminStorage(event)
    const shouldPublish = body?.publishNow === true
    const note = typeof body?.commitNote === 'string' ? body.commitNote.trim() : ''

    if (shouldPublish) {
      const commitMsg = note
        ? `chore(config): update studio settings - ${note}`
        : `chore(config): update ${changes.map((c) => c.path).join(', ')}`
      const commitResult = await storage.publishBatch(changes, commitMsg)

      const refreshed = await Promise.all(
        ALLOWED_DATA_CONFIG_KEYS.map(async (key) => ({
          key,
          file: await storage.readFile(repoRelativeDataPath(key)),
        }))
      )
      const shas: Partial<Record<AdminDataConfigKey, string | undefined>> = {}
      for (const entry of refreshed) {
        shas[entry.key] = entry.file?.sha
      }

      return {
        success: true,
        data: {
          mode: storage.mode,
          published: true,
          commit: commitResult,
          updated,
          shas,
        },
      }
    }

    if (storage.mode === 'github') {
      return {
        success: true,
        data: {
          mode: 'github',
          published: false,
          updated,
          stagedOnClientOnly: true,
        },
      }
    }

    for (const change of changes) {
      await storage.writeDraft(change.path, change.content)
    }

    return {
      success: true,
      data: {
        mode: 'local',
        published: false,
        updated,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'settings.post')
  }
})

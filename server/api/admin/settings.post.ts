import { requireAdminSession } from '../../utils/admin/auth'
import {
  validateCurrencyConfig,
  validateSiteConfig,
} from '../../utils/admin/configValidator'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { repoRelativeDataPath } from '../../utils/admin/pathGuard'
import { getAdminStorage, type CommitFileChange } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const body = await readBody<{
      currencyConfig?: unknown
      siteConfig?: unknown
      shas?: { currencyConfig?: unknown; siteConfig?: unknown }
      publishNow?: unknown
      commitNote?: unknown
    }>(event)

    const changes: CommitFileChange[] = []
    const updated: Record<string, unknown> = {}

    if (body?.currencyConfig !== undefined) {
      const check = validateCurrencyConfig(body.currencyConfig)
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
      updated.currencyConfig = check.normalized
      changes.push({
        path: repoRelativeDataPath('currencyConfig'),
        content: `${JSON.stringify(check.normalized, null, 2)}\n`,
        action: 'upsert',
        ...(typeof body?.shas?.currencyConfig === 'string' && body.shas.currencyConfig
          ? { baseSha: body.shas.currencyConfig }
          : {}),
      })
    }

    if (body?.siteConfig !== undefined) {
      const check = validateSiteConfig(body.siteConfig)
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
      updated.siteConfig = check.normalized
      changes.push({
        path: repoRelativeDataPath('siteConfig'),
        content: `${JSON.stringify(check.normalized, null, 2)}\n`,
        action: 'upsert',
        ...(typeof body?.shas?.siteConfig === 'string' && body.shas.siteConfig
          ? { baseSha: body.shas.siteConfig }
          : {}),
      })
    }

    if (changes.length === 0) {
      setResponseStatus(event, 400)
      return {
        success: false,
        error: {
          code: 'NO_CHANGES',
          message: 'Provide currencyConfig and/or siteConfig to save.',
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

      // Read back updated SHAs so subsequent saves match the new tree.
      const [currencyAfter, siteAfter] = await Promise.all([
        storage.readFile('data/currencyConfig.json'),
        storage.readFile('data/siteConfig.json'),
      ])

      return {
        success: true,
        data: {
          mode: commitResult.mode,
          published: true,
          commitHash: commitResult.shortSha,
          commitSha: commitResult.commitSha,
          commitUrl: commitResult.commitUrl,
          savedAt: commitResult.publishedAt,
          shas: {
            currencyConfig: currencyAfter?.sha,
            siteConfig: siteAfter?.sha,
          },
          ...updated,
        },
      }
    }

    const newShas: Record<string, string | undefined> = {}
    for (const change of changes) {
      const key = change.path.includes('currencyConfig') ? 'currencyConfig' : 'siteConfig'
      const saved = await storage.writeDraft(change.path, change.content, {
        commitMessage: `chore(config): update ${change.path}`,
        expectedSha: change.baseSha,
      })
      newShas[key] = saved.sha
    }

    return {
      success: true,
      data: {
        mode: storage.mode,
        published: false,
        savedAt: new Date().toISOString(),
        shas: newShas,
        ...updated,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'settings.post')
  }
})

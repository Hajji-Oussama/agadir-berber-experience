import { requireAdminSession } from '../../utils/admin/auth'
import { validateDataConfigPayload } from '../../utils/admin/configValidator'
import {
  buildSharedSiblingChanges,
  prepareValidatedArticleWrite,
  sendAdminError,
} from '../../utils/admin/endpointHelpers'
import {
  assertSafeRepoPath,
  normalizeContentType,
  repoRelativeDataPath,
  type AdminDataConfigKey,
} from '../../utils/admin/pathGuard'
import { getAdminStorage, type CommitFileChange } from '../../utils/admin/storage'

interface BatchFileInput {
  locale?: unknown
  slug?: unknown
  type?: unknown
  configKey?: unknown
  metadata?: unknown
  rawContent?: unknown
  data?: unknown
  action?: 'upsert' | 'delete'
  baseSha?: unknown
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const body = await readBody<{
      locale?: unknown
      slug?: unknown
      type?: unknown
      metadata?: unknown
      rawContent?: unknown
      baseSha?: unknown
      commitNote?: unknown
      syncSharedLocales?: unknown
      files?: unknown
    }>(event)

    const storage = getAdminStorage(event)

    const commitNote = typeof body?.commitNote === 'string' ? body.commitNote.trim() : ''
    const warnings: string[] = []
    const changes: CommitFileChange[] = []
    let primaryPath = ''
    let summaryLabel = ''

    if (Array.isArray(body?.files) && body.files.length > 0) {
      if (body.files.length > 25) {
        setResponseStatus(event, 400)
        return {
          success: false,
          error: {
            code: 'BATCH_TOO_LARGE',
            message: 'Atomic batch publish accepts at most 25 files per commit.',
          },
        }
      }

      for (const rawEntry of body.files as BatchFileInput[]) {
        if (typeof rawEntry?.configKey === 'string') {
          const key = rawEntry.configKey as AdminDataConfigKey
          const repoPath = repoRelativeDataPath(key)
          const valid = validateDataConfigPayload(key, rawEntry.data)
          if (!valid.isValid) {
            setResponseStatus(event, 400)
            return {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: valid.errors.join(' '),
                details: valid.errors,
              },
            }
          }
          changes.push({
            path: assertSafeRepoPath(repoPath),
            content: `${JSON.stringify(valid.normalized, null, 2)}\n`,
            action: 'upsert',
            ...(typeof rawEntry.baseSha === 'string' && rawEntry.baseSha
              ? { baseSha: rawEntry.baseSha }
              : {}),
          })
          continue
        }

        const locale = rawEntry?.locale
        const slug = rawEntry?.slug
        if (typeof locale !== 'string' || typeof slug !== 'string') {
          setResponseStatus(event, 400)
          return {
            success: false,
            error: {
              code: 'MISSING_PARAMS',
              message: 'Each file entry requires locale & slug or configKey.',
            },
          }
        }

        if (rawEntry.action === 'delete') {
          const contentType = normalizeContentType(rawEntry.type)
          if (contentType === 'experience') {
            setResponseStatus(event, 403)
            return {
              success: false,
              error: {
                code: 'EXPERIENCE_DELETE_FORBIDDEN',
                message: 'Experiences cannot be deleted.',
              },
            }
          }
          changes.push({
            path: assertSafeRepoPath(`content/${locale}/blog/${slug}.md`),
            content: '',
            action: 'delete',
            ...(typeof rawEntry.baseSha === 'string' && rawEntry.baseSha
              ? { baseSha: rawEntry.baseSha }
              : {}),
          })
          continue
        }

        const prepared = prepareValidatedArticleWrite({
          locale,
          slug,
          type: rawEntry.type,
          metadata: (rawEntry.metadata ?? {}) as Record<string, unknown>,
          rawContent: typeof rawEntry.rawContent === 'string' ? rawEntry.rawContent : '',
          baseSha: typeof rawEntry.baseSha === 'string' ? rawEntry.baseSha : undefined,
        })
        if (!prepared.ok) {
          setResponseStatus(event, 400)
          return {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: prepared.errors.join(' '),
              details: prepared.errors,
            },
          }
        }
        changes.push(prepared.data.change)
        warnings.push(...prepared.data.warnings)
      }

      primaryPath = changes[0]?.path ?? ''
      summaryLabel = `content(cms): batch publish ${changes.length} file${changes.length === 1 ? '' : 's'}`
    } else {
      const locale = body?.locale
      const slug = body?.slug
      if (typeof locale !== 'string' || typeof slug !== 'string') {
        setResponseStatus(event, 400)
        return {
          success: false,
          error: { code: 'MISSING_PARAMS', message: 'Body fields locale and slug are required.' },
        }
      }

      const prepared = prepareValidatedArticleWrite({
        locale,
        slug,
        type: body?.type,
        metadata: (body?.metadata ?? {}) as Record<string, unknown>,
        rawContent: typeof body?.rawContent === 'string' ? body.rawContent : '',
        baseSha: typeof body?.baseSha === 'string' ? body.baseSha : undefined,
      })
      if (!prepared.ok) {
        setResponseStatus(event, 400)
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: prepared.errors.join(' '),
            details: prepared.errors,
          },
        }
      }

      changes.push(prepared.data.change)
      warnings.push(...prepared.data.warnings)
      primaryPath = prepared.data.repoPath
      summaryLabel = `content(cms): publish ${slug} [${locale}/${prepared.data.contentType}]`

      if (body?.syncSharedLocales === true) {
        const siblingBatch = await buildSharedSiblingChanges(storage, {
          sourceLocale: locale,
          slug,
          contentType: prepared.data.contentType,
          sourceMetadata: (body?.metadata ?? {}) as Record<string, unknown>,
        })
        changes.push(...siblingBatch.changes)
        warnings.push(...siblingBatch.warnings)
        if (siblingBatch.syncedLocales.length > 0) {
          summaryLabel = `content(cms): publish ${slug} [${locale}+${siblingBatch.syncedLocales.join(',')} / ${prepared.data.contentType}]`
        }
      }
    }

    const commitMessage = commitNote ? `${summaryLabel} - ${commitNote}` : summaryLabel
    const result = await storage.publishBatch(changes, commitMessage)

    return {
      success: true,
      data: {
        commitHash: result.shortSha,
        commitSha: result.commitSha,
        commitUrl: result.commitUrl,
        mode: result.mode,
        branch: result.branch,
        publishedAt: result.publishedAt,
        targetFile: primaryPath,
        filesCommitted: result.filesCommitted,
        mediaSynced: [],
        warnings,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'publish.post')
  }
})

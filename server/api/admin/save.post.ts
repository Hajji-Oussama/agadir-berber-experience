import { requireAdminSession } from '../../utils/admin/auth'
import {
  prepareValidatedArticleWrite,
  sendAdminError,
} from '../../utils/admin/endpointHelpers'
import { getAdminStorage } from '../../utils/admin/storage'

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
    }>(event)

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

    const storage = getAdminStorage(event)
    const writeResult = await storage.writeDraft(
      prepared.data.repoPath,
      prepared.data.content,
      {
        commitMessage: `chore(cms): save ${slug} [${locale}/${prepared.data.contentType}]`,
        expectedSha: prepared.data.change.baseSha,
      }
    )

    return {
      success: true,
      data: {
        path: writeResult.path,
        sha: writeResult.sha,
        mode: writeResult.mode,
        type: prepared.data.contentType,
        savedAt: writeResult.savedAt,
        warnings: prepared.data.warnings,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'save.post')
  }
})

import { requireAdminSession } from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import {
  contentDirFor,
  normalizeContentType,
  repoRelativeContentPath,
} from '../../utils/admin/pathGuard'
import { getAdminStorage } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const body = await readBody<{
      locale?: unknown
      slug?: unknown
      type?: unknown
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

    const contentType = normalizeContentType(body?.type)
    if (contentType === 'experience') {
      setResponseStatus(event, 403)
      return {
        success: false,
        error: {
          code: 'EXPERIENCE_DELETE_FORBIDDEN',
          message: 'Experiences are a protected catalog and cannot be deleted. Edit them instead.',
        },
      }
    }

    const repoPath = repoRelativeContentPath(locale, slug, contentType)
    const storage = getAdminStorage(event)

    try {
      await storage.deleteFile(repoPath, {
        commitMessage: `content(cms): remove ${slug} [${locale}/blog]`,
        expectedSha: typeof body?.baseSha === 'string' ? body.baseSha : undefined,
      })
    } catch (err) {
      if ((err as { code?: string })?.code === 'FILE_NOT_FOUND') {
        setResponseStatus(event, 404)
        return {
          success: false,
          error: {
            code: 'ARTICLE_NOT_FOUND',
            message: `No article at content/${locale}/${contentDirFor(contentType)}/${slug}.md.`,
          },
        }
      }
      throw err
    }

    return {
      success: true,
      message:
        storage.mode === 'github'
          ? 'Article deleted from repository'
          : 'Article safely moved to trash',
      mode: storage.mode,
    }
  } catch (err) {
    return sendAdminError(event, err, 'delete.post')
  }
})

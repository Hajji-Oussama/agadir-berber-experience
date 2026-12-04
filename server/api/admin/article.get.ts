import { requireAdminSession } from '../../utils/admin/auth'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { parseArticleFile } from '../../utils/admin/fileOps'
import {
  contentDirFor,
  normalizeContentType,
  repoRelativeContentPath,
} from '../../utils/admin/pathGuard'
import { getAdminStorage } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const query = getQuery(event)
    const locale = Array.isArray(query.locale) ? query.locale[0] : query.locale
    const slug = Array.isArray(query.slug) ? query.slug[0] : query.slug
    if (typeof locale !== 'string' || typeof slug !== 'string' || !locale || !slug) {
      setResponseStatus(event, 400)
      return {
        success: false,
        error: { code: 'MISSING_PARAMS', message: 'Query params locale and slug are required.' },
      }
    }

    const contentType = normalizeContentType(
      Array.isArray(query.type) ? query.type[0] : query.type
    )
    const repoPath = repoRelativeContentPath(locale, slug, contentType)
    const storage = getAdminStorage(event)
    const file = await storage.readFile(repoPath)

    if (!file) {
      setResponseStatus(event, 404)
      return {
        success: false,
        error: {
          code: contentType === 'experience' ? 'EXPERIENCE_NOT_FOUND' : 'ARTICLE_NOT_FOUND',
          message: `No ${contentType} at content/${locale}/${contentDirFor(contentType)}/${slug}.md.`,
        },
      }
    }

    let parsed: { metadata: Record<string, unknown>; body: string }
    try {
      parsed = parseArticleFile(file.content)
    } catch (err) {
      setResponseStatus(event, 422)
      return {
        success: false,
        error: {
          code: 'FRONTMATTER_PARSE_ERROR',
          message: err instanceof Error ? err.message : 'Unparseable frontmatter.',
        },
      }
    }

    return {
      success: true,
      data: {
        metadata: parsed.metadata,
        rawContent: parsed.body,
        type: contentType,
        sha: file.sha,
        path: file.path,
        mode: storage.mode,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'article.get')
  }
})

import { requireAdminSession } from '../../utils/admin/auth'
import { mapWithConcurrency, sendAdminError } from '../../utils/admin/endpointHelpers'
import { parseArticleFile } from '../../utils/admin/fileOps'
import {
  ALLOWED_LOCALES,
  contentDirFor,
  normalizeContentType,
} from '../../utils/admin/pathGuard'
import { getAdminStorage } from '../../utils/admin/storage'

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asPositiveInt(value: unknown, fallback: number): number {
  const num = typeof value === 'string' ? parseInt(value, 10) : Number(value)
  return Number.isInteger(num) && (num as number) > 0 ? (num as number) : fallback
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const query = getQuery(event)
    const rawPage = Array.isArray(query.page) ? query.page[0] : query.page
    const rawLimit = Array.isArray(query.limit) ? query.limit[0] : query.limit
    const rawLocale = Array.isArray(query.locale) ? query.locale[0] : query.locale
    const rawSearch = Array.isArray(query.search) ? query.search[0] : query.search

    const contentType = normalizeContentType(
      Array.isArray(query.type) ? query.type[0] : query.type
    )
    const contentDir = contentDirFor(contentType)

    const limit = Math.min(50, asPositiveInt(rawLimit, 10))
    const localeFilter =
      rawLocale === 'ar' || rawLocale === 'en' || rawLocale === 'fr' ? rawLocale : 'all'
    const search = typeof rawSearch === 'string' ? rawSearch.trim().toLowerCase() : ''

    const storage = getAdminStorage(event)

    const fileTargets: { locale: string; name: string; repoPath: string }[] = []
    for (const locale of ALLOWED_LOCALES) {
      const dir = `content/${locale}/${contentDir}`
      const entries = await storage.listDir(dir)
      for (const entry of entries) {
        if (!entry.name.endsWith('.md')) continue
        fileTargets.push({ locale, name: entry.name, repoPath: entry.path })
      }
    }

    const loaded = await mapWithConcurrency(fileTargets, 6, async (target) => {
      try {
        const file = await storage.readFile(target.repoPath)
        if (!file) return null
        const { metadata } = parseArticleFile(file.content)
        const title = asString(metadata.title)
        const slug = target.name.replace(/\.md$/, '')
        if (
          search !== '' &&
          !title.toLowerCase().includes(search) &&
          !slug.toLowerCase().includes(search)
        ) {
          return null
        }
        return {
          slug,
          locale: target.locale,
          type: contentType,
          title,
          description: asString(metadata.description),
          date: asString(metadata.date),
          image: asString(metadata.image),
          price:
            typeof metadata.price === 'number'
              ? metadata.price
              : Number(metadata.price) || null,
          duration: asString(metadata.duration),
          category: asString(metadata.category),
          featured: metadata.featured === true || metadata.featured === 'true',
          path: target.repoPath,
          sha: file.sha,
        }
      } catch {
        return null
      }
    })

    const items = loaded.filter((item): item is NonNullable<typeof item> => item !== null)
    items.sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.locale.localeCompare(b.locale) ||
        a.slug.localeCompare(b.slug)
    )

    const counts = {
      total: items.length,
      ar: items.filter((i) => i.locale === 'ar').length,
      en: items.filter((i) => i.locale === 'en').length,
      fr: items.filter((i) => i.locale === 'fr').length,
    }

    const filtered =
      localeFilter === 'all' ? items : items.filter((i) => i.locale === localeFilter)
    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const currentPage = Math.min(Math.max(1, asPositiveInt(rawPage, 1)), totalPages)
    const pageItems = filtered.slice((currentPage - 1) * limit, currentPage * limit)

    return {
      success: true,
      data: {
        items: pageItems,
        total,
        totalPages,
        currentPage,
        counts,
        type: contentType,
        mode: storage.mode,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'articles.get')
  }
})

import {
  syncBlogBookingCards,
  syncExperienceBodyPrices,
} from '../../../utils/priceSync'
import { requireAdminSession } from '../../utils/admin/auth'
import {
  mapWithConcurrency,
  prepareValidatedArticleWrite,
  sendAdminError,
} from '../../utils/admin/endpointHelpers'
import { parseArticleFile } from '../../utils/admin/fileOps'
import {
  ALLOWED_LOCALES,
  assertValidSlug,
  repoRelativeContentPath,
  type AdminLocale,
} from '../../utils/admin/pathGuard'
import { getAdminStorage, type CommitFileChange } from '../../utils/admin/storage'

interface DiffSummaryEntry {
  path: string
  kind: 'experience' | 'blog'
  locale: AdminLocale
  slug: string
  details: string[]
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const body = await readBody<{
      updates?: unknown
      preview?: unknown
      commitNote?: unknown
    }>(event)

    if (!Array.isArray(body?.updates) || body.updates.length === 0) {
      setResponseStatus(event, 400)
      return {
        success: false,
        error: {
          code: 'MISSING_UPDATES',
          message: 'Provide at least one { slug, price } update.',
        },
      }
    }

    if (body.updates.length > 20) {
      setResponseStatus(event, 400)
      return {
        success: false,
        error: {
          code: 'TOO_MANY_UPDATES',
          message: 'At most 20 experience prices can be synced in one batch.',
        },
      }
    }

    const priceBySlug = new Map<string, number>()
    for (const entry of body.updates) {
      const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
      const slug = typeof item.slug === 'string' ? item.slug.trim() : ''
      assertValidSlug(slug)
      const priceNum = Number(item.price)
      if (!Number.isFinite(priceNum) || priceNum < 20 || priceNum > 50000) {
        setResponseStatus(event, 400)
        return {
          success: false,
          error: {
            code: 'INVALID_PRICE',
            message: `Invalid MAD price for "${slug}" (must be 20–50000).`,
          },
        }
      }
      priceBySlug.set(slug, Math.round(priceNum))
    }

    const storage = getAdminStorage(event)
    const changes: CommitFileChange[] = []
    const diffs: DiffSummaryEntry[] = []
    let experienceFileCount = 0
    let blogFileCount = 0
    let blogCardsUpdatedCount = 0

    // 1. Update matching experience files across all locales
    const expTargets: { slug: string; locale: AdminLocale; price: number }[] = []
    for (const [slug, price] of priceBySlug.entries()) {
      for (const locale of ALLOWED_LOCALES) {
        expTargets.push({ slug, locale, price })
      }
    }

    const expResults = await mapWithConcurrency(expTargets, 6, async ({ slug, locale, price }) => {
      const repoPath = repoRelativeContentPath(locale, slug, 'experience')
      const file = await storage.readFile(repoPath)
      if (!file) return null

      const parsed = parseArticleFile(file.content)
      const oldRaw = Number(parsed.metadata.price)
      const oldPrice = Number.isFinite(oldRaw) && oldRaw > 0 ? Math.round(oldRaw) : null
      const synced = syncExperienceBodyPrices(parsed.body, oldPrice, price)

      if (oldPrice === price && !synced.changed) return null

      const nextMeta = { ...parsed.metadata, price }
      const prepared = prepareValidatedArticleWrite({
        locale,
        slug,
        type: 'experience',
        metadata: nextMeta,
        rawContent: synced.body,
        baseSha: file.sha,
      })
      if (!prepared.ok) {
        throw Object.assign(new Error(prepared.errors.join(' ')), {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          details: prepared.errors,
        })
      }

      const details: string[] = []
      if (oldPrice !== price) details.push(`frontmatter ${oldPrice ?? '?'} -> ${price} MAD`)
      if (synced.stats.tableReplacements > 0) {
        details.push(`${synced.stats.tableReplacements} table price(s)`)
      }
      if (synced.stats.bookingCardReplacements > 0) {
        details.push(`${synced.stats.bookingCardReplacements} booking card(s)`)
      }
      if (synced.stats.priceTagReplacements > 0) {
        details.push(`${synced.stats.priceTagReplacements} :price tag(s)`)
      }

      return {
        change: prepared.data.change,
        diff: {
          path: prepared.data.repoPath,
          kind: 'experience' as const,
          locale,
          slug,
          details,
        },
      }
    })

    for (const item of expResults) {
      if (!item) continue
      changes.push(item.change)
      diffs.push(item.diff)
      experienceFileCount += 1
    }

    // 2. Scan all blog articles across locales for matching :booking-card links
    const blogTargets: { locale: AdminLocale; slug: string; repoPath: string }[] = []
    for (const locale of ALLOWED_LOCALES) {
      const entries = await storage.listDir(`content/${locale}/blog`)
      for (const entry of entries) {
        if (!entry.name.endsWith('.md')) continue
        blogTargets.push({
          locale,
          slug: entry.name.replace(/\.md$/, ''),
          repoPath: entry.path,
        })
      }
    }

    const blogResults = await mapWithConcurrency(
      blogTargets,
      6,
      async ({ locale, slug, repoPath }) => {
        const file = await storage.readFile(repoPath)
        if (!file) return null
        const parsed = parseArticleFile(file.content)
        const synced = syncBlogBookingCards(parsed.body, priceBySlug)
        if (!synced.changed) return null

        const prepared = prepareValidatedArticleWrite({
          locale,
          slug,
          type: 'blog',
          metadata: parsed.metadata,
          rawContent: synced.body,
          baseSha: file.sha,
        })
        if (!prepared.ok) {
          throw Object.assign(new Error(prepared.errors.join(' ')), {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            details: prepared.errors,
          })
        }

        return {
          change: prepared.data.change,
          cardsUpdated: synced.stats.blogBookingCardReplacements,
          diff: {
            path: prepared.data.repoPath,
            kind: 'blog' as const,
            locale,
            slug,
            details: [`${synced.stats.blogBookingCardReplacements} booking card(s)`],
          },
        }
      }
    )

    for (const item of blogResults) {
      if (!item) continue
      changes.push(item.change)
      diffs.push(item.diff)
      blogFileCount += 1
      blogCardsUpdatedCount += item.cardsUpdated
    }

    const isPreview = body?.preview === true
    if (isPreview) {
      return {
        success: true,
        data: {
          preview: true,
          experienceFileCount,
          blogFileCount,
          blogCardsUpdatedCount,
          totalFiles: changes.length,
          diffs,
          summaryMessage: `Will update ${experienceFileCount} experience file${experienceFileCount === 1 ? '' : 's'} + ${blogCardsUpdatedCount} blog booking card${blogCardsUpdatedCount === 1 ? '' : 's'} (${blogFileCount} blog file${blogFileCount === 1 ? '' : 's'}) in 1 atomic commit.`,
        },
      }
    }

    if (changes.length === 0) {
      return {
        success: true,
        data: {
          preview: false,
          experienceFileCount: 0,
          blogFileCount: 0,
          blogCardsUpdatedCount: 0,
          totalFiles: 0,
          diffs: [],
          commit: null,
        },
      }
    }

    const slugNotes = Array.from(priceBySlug.entries())
      .map(([s, p]) => `${s}:${p}`)
      .join(', ')
    const note = typeof body?.commitNote === 'string' ? body.commitNote.trim() : ''
    const commitMsg = note || `chore(pricing): sync ${slugNotes} across experiences & blog`
    const commit = await storage.publishBatch(changes, commitMsg)

    return {
      success: true,
      data: {
        preview: false,
        experienceFileCount,
        blogFileCount,
        blogCardsUpdatedCount,
        totalFiles: changes.length,
        diffs,
        commit,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'sync-prices.post')
  }
})

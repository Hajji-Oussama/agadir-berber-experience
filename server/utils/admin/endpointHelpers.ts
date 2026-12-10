import type { H3Event } from 'h3'
import { createLogger } from '../../../utils/logger'
import { syncExperienceBodyPrices } from '../../../utils/priceSync'
import { parseArticleFile, serializeArticleFile } from './fileOps'
import {
  ALLOWED_LOCALES,
  contentDirFor,
  normalizeContentType,
  repoRelativeContentPath,
  type AdminContentType,
  type AdminLocale,
} from './pathGuard'
import { validateArticlePayload } from './validator'
import type { AdminStorageAdapter, CommitFileChange } from './storage/types'

const log = createLogger('admin/endpoints')

const BLOG_KEY_ORDER = [
  'title',
  'description',
  'category',
  'featured',
  'image',
  'author',
  'date',
  'focusKeyword',
  'quickAnswer',
  'noindex',
  'faqs',
  'sitemap',
] as const

const EXPERIENCE_KEY_ORDER = [
  'title',
  'description',
  'image',
  'price',
  'duration',
  'category',
  'featured',
  'vehicle',
  'seats',
  'gallery',
  'focusKeyword',
  'quickAnswer',
  'noindex',
  'faqs',
  'sitemap',
] as const

export function sendAdminError(event: H3Event, err: unknown, fnName = 'handler') {
  const errObj = err as { statusCode?: unknown; code?: unknown; details?: unknown; message?: unknown }
  const statusCode = typeof errObj?.statusCode === 'number' ? errObj.statusCode : 500
  const code = typeof errObj?.code === 'string' ? errObj.code : 'INTERNAL_ERROR'
  const message =
    err instanceof Error
      ? err.message
      : typeof errObj?.message === 'string'
        ? errObj.message
        : 'Unexpected error.'

  if (statusCode >= 500) {
    log.error(fnName, message, err, { statusCode, code })
  } else {
    log.warn(fnName, message, { statusCode, code })
  }

  setResponseStatus(event, statusCode)
  return {
    success: false,
    error: {
      code,
      message,
      ...(Array.isArray(errObj?.details) ? { details: errObj.details } : {}),
    },
  }
}

export function orderArticleMetadata(
  contentType: AdminContentType,
  source: Record<string, unknown>
): Record<string, unknown> {
  const canonicalOrder =
    contentType === 'experience' ? EXPERIENCE_KEY_ORDER : BLOG_KEY_ORDER
  const ordered: Record<string, unknown> = {}
  for (const key of canonicalOrder) {
    if (source[key] !== undefined) ordered[key] = source[key]
  }
  for (const [key, value] of Object.entries(source)) {
    if (!(key in ordered)) ordered[key] = value
  }
  return ordered
}

export interface ValidatedArticleChange {
  repoPath: string
  content: string
  contentType: AdminContentType
  warnings: string[]
  change: CommitFileChange
}

export function prepareValidatedArticleWrite(input: {
  locale: string
  slug: string
  type?: unknown
  metadata?: Record<string, unknown>
  rawContent: string
  baseSha?: string
}): { ok: true; data: ValidatedArticleChange } | { ok: false; errors: string[] } {
  const contentType = normalizeContentType(input.type)
  const meta = { ...(input.metadata ?? {}) }
  const result = validateArticlePayload(
    input.locale,
    input.slug,
    meta,
    input.rawContent,
    contentType
  )
  if (!result.isValid) {
    return { ok: false, errors: result.errors }
  }
  const ordered = orderArticleMetadata(contentType, meta)
  const fileContent = serializeArticleFile(ordered, input.rawContent)
  const repoPath = repoRelativeContentPath(input.locale, input.slug, contentType)

  return {
    ok: true,
    data: {
      repoPath,
      content: fileContent,
      contentType,
      warnings: result.warnings,
      change: {
        path: repoPath,
        content: fileContent,
        action: 'upsert',
        ...(typeof input.baseSha === 'string' && input.baseSha.trim() !== ''
          ? { baseSha: input.baseSha.trim() }
          : {}),
      },
    },
  }
}

const SHARED_SYNC_KEYS = [
  'image',
  'gallery',
  'price',
  'category',
  'featured',
  'date',
  'noindex',
] as const

export async function buildSharedSiblingChanges(
  storage: AdminStorageAdapter,
  input: {
    sourceLocale: string
    slug: string
    contentType: AdminContentType
    sourceMetadata: Record<string, unknown>
  }
): Promise<{
  changes: CommitFileChange[]
  syncedLocales: AdminLocale[]
  warnings: string[]
}> {
  const changes: CommitFileChange[] = []
  const syncedLocales: AdminLocale[] = []
  const warnings: string[] = []

  const siblingLocales = ALLOWED_LOCALES.filter((l) => l !== input.sourceLocale)
  const loaded = await Promise.all(
    siblingLocales.map(async (loc) => {
      const p = repoRelativeContentPath(loc, input.slug, input.contentType)
      const file = await storage.readFile(p)
      return file ? { locale: loc, file } : null
    })
  )

  for (const item of loaded) {
    if (!item) continue
    try {
      const parsed = parseArticleFile(item.file.content)
      const nextMeta: Record<string, unknown> = { ...parsed.metadata }
      let changed = false

      for (const key of SHARED_SYNC_KEYS) {
        const srcVal = input.sourceMetadata[key]
        if (srcVal === undefined || srcVal === '' || (Array.isArray(srcVal) && srcVal.length === 0)) {
          if (key in nextMeta) {
            delete nextMeta[key]
            changed = true
          }
          continue
        }
        if (JSON.stringify(nextMeta[key]) !== JSON.stringify(srcVal)) {
          nextMeta[key] = Array.isArray(srcVal) ? [...srcVal] : srcVal
          changed = true
        }
      }

      let nextBody = parsed.body
      if (input.contentType === 'experience') {
        const oldRaw = Number(parsed.metadata.price)
        const nextRaw = Number(input.sourceMetadata.price)
        if (Number.isFinite(nextRaw) && nextRaw > 0) {
          const oldPrice = Number.isFinite(oldRaw) && oldRaw > 0 ? Math.round(oldRaw) : null
          const priceSynced = syncExperienceBodyPrices(parsed.body, oldPrice, Math.round(nextRaw))
          if (priceSynced.changed) {
            nextBody = priceSynced.body
            changed = true
          }
        }
      }

      if (!changed) continue

      const prepared = prepareValidatedArticleWrite({
        locale: item.locale,
        slug: input.slug,
        type: input.contentType,
        metadata: nextMeta,
        rawContent: nextBody,
        baseSha: item.file.sha,
      })
      if (prepared.ok) {
        changes.push(prepared.data.change)
        syncedLocales.push(item.locale)
        warnings.push(...prepared.data.warnings)
      }
    } catch (err) {
      log.warn('buildSharedSiblingChanges', 'Skipped malformed sibling locale', {
        locale: item.locale,
        slug: input.slug,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  return { changes, syncedLocales, warnings }
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let nextIndex = 0

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex++
      results[current] = await fn(items[current])
    }
  }

  const workerCount = Math.max(1, Math.min(limit, items.length))
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
  return results
}

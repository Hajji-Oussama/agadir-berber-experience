import type { H3Event } from 'h3'
import { createLogger } from '../../../utils/logger'
import { parseArticleFile, serializeArticleFile } from './fileOps'
import {
  contentDirFor,
  normalizeContentType,
  repoRelativeContentPath,
  type AdminContentType,
} from './pathGuard'
import { validateArticlePayload } from './validator'
import type { CommitFileChange } from './storage/types'

const log = createLogger('admin/endpoints')

const BLOG_KEY_ORDER = [
  'title',
  'description',
  'category',
  'featured',
  'image',
  'author',
  'date',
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

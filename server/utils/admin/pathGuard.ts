import path from 'node:path'
import { existsSync } from 'node:fs'

export type AdminLocale = 'ar' | 'en' | 'fr'

export const ALLOWED_LOCALES: readonly AdminLocale[] = ['ar', 'en', 'fr']

/**
 * Admin-managed content types. `blog` maps to `content/<locale>/blog/`,
 * `experience` maps to `content/<locale>/experiences/`. The strict
 * localization rule applies to both: locale path segments are never mixed.
 */
export type AdminContentType = 'blog' | 'experience'

export const ALLOWED_CONTENT_TYPES: readonly AdminContentType[] = ['blog', 'experience']

/** Canonical experience slugs (the 6 core adventure tours). */
export const EXPERIENCE_SLUGS: readonly string[] = [
  'quad-biking',
  'buggy-off-road',
  'horse-riding',
  'camel-trekking',
  'cooking-class',
  'pottery-workshop',
]

const SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/
const MAX_SLUG_LENGTH = 120
const MAX_FILENAME_LENGTH = 180
const MEDIA_FILENAME_PATTERN = /^[\p{L}\p{N}._\-() ]+$/u

export interface GuardError extends Error {
  statusCode: number
  code: string
}

function guardError(statusCode: number, code: string, message: string): GuardError {
  const err = new Error(message) as GuardError
  err.statusCode = statusCode
  err.code = code
  return err
}

/**
 * Resolve the project root at runtime. Works in dev (cwd = root) and in
 * production when the Nitro server is launched from the project root.
 * Falls back to process.cwd() when no marker is found.
 */
export function findProjectRoot(): string {
  let dir = path.resolve(process.cwd())
  for (let depth = 0; depth < 5; depth++) {
    try {
      if (
        existsSync(path.join(dir, 'content')) &&
        existsSync(path.join(dir, 'nuxt.config.ts'))
      ) {
        return dir
      }
    } catch {
      // ignore and keep walking up
    }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return path.resolve(process.cwd())
}

export function contentRoot(): string {
  return path.join(findProjectRoot(), 'content')
}

export function mediaRoot(destination: MediaDestination = 'blog'): string {
  return path.join(findProjectRoot(), 'public', 'images', destination)
}

/** Media upload destinations: `blog` -> `public/images/blog/`, `experiences` -> `public/images/experiences/`. */
export type MediaDestination = 'blog' | 'experiences'

export const ALLOWED_MEDIA_DESTINATIONS: readonly MediaDestination[] = [
  'blog',
  'experiences',
]

/**
 * Normalize a raw `destination` field to a MediaDestination.
 * Defaults to `experiences` (the primary upload target for new imagery).
 */
export function normalizeMediaDestination(raw: unknown): MediaDestination {
  if (raw == null || raw === '') return 'experiences'
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value === 'blog' || value === 'experiences') return value
  throw guardError(
    400,
    'INVALID_DESTINATION',
    'Destination must be strictly one of: blog, experiences.'
  )
}

/** Public URL prefix for a destination: `/images/blog/` or `/images/experiences/`. */
export function mediaUrlPrefixFor(destination: MediaDestination): string {
  return `/images/${destination}/`
}

function isWithin(parentDir: string, childPath: string): boolean {
  const normalizedParent = path.resolve(parentDir)
  const normalizedChild = path.resolve(childPath)
  return (
    normalizedChild === normalizedParent ||
    normalizedChild.startsWith(normalizedParent + path.sep)
  )
}

function assertValidLocale(locale: unknown): asserts locale is AdminLocale {
  if (typeof locale !== 'string' || !(ALLOWED_LOCALES as readonly string[]).includes(locale)) {
    throw guardError(400, 'INVALID_LOCALE', 'Locale must be strictly one of: ar, en, fr.')
  }
}

export function assertValidSlug(slug: unknown): asserts slug is string {
  if (typeof slug !== 'string' || slug.length === 0 || slug.length > MAX_SLUG_LENGTH) {
    throw guardError(400, 'INVALID_SLUG', 'Slug must be a non-empty string up to 120 characters.')
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw guardError(
      400,
      'INVALID_SLUG',
      'Slug must be alphanumeric with hyphens or underscores only.'
    )
  }
}

function assertValidContentType(contentType: unknown): asserts contentType is AdminContentType {
  if (
    typeof contentType !== 'string' ||
    !(ALLOWED_CONTENT_TYPES as readonly string[]).includes(contentType)
  ) {
    throw guardError(400, 'INVALID_CONTENT_TYPE', 'Type must be strictly one of: blog, experience.')
  }
}

/**
 * Normalize a raw `type` query/body value to an AdminContentType.
 * Accepts the plural alias `experiences`; defaults to `blog` when omitted
 * so every pre-existing blog-only caller keeps working.
 */
export function normalizeContentType(raw: unknown): AdminContentType {
  if (raw == null || raw === '') return 'blog'
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value === 'experiences') return 'experience'
  assertValidContentType(value)
  return value
}

/** Content subdirectory for a type: `blog` or `experiences`. */
export function contentDirFor(contentType: AdminContentType): string {
  return contentType === 'experience' ? 'experiences' : 'blog'
}

/** Public route segment for a type: `blog` or `experiences`. */
export function routeSegmentFor(contentType: AdminContentType): string {
  return contentDirFor(contentType)
}

/**
 * Resolve `<rootDir>/content/<locale>/<blog|experiences>/<slug>.md` with
 * strict traversal protection. Throws 400 on invalid input, 403 on
 * traversal. The `contentType` parameter defaults to `blog` for backward
 * compatibility with blog-only callers.
 */
export function resolveSafeContentPath(
  locale: string,
  slug: string,
  contentType: AdminContentType = 'blog'
): string {
  assertValidLocale(locale)
  assertValidSlug(slug)
  assertValidContentType(contentType)
  const safeContentRoot = contentRoot()
  const resolvedPath = path.resolve(
    safeContentRoot,
    locale,
    contentDirFor(contentType),
    `${slug}.md`
  )
  if (!isWithin(safeContentRoot, resolvedPath)) {
    throw guardError(403, 'PATH_TRAVERSAL', 'Resolved content path escapes the allowed content root.')
  }
  return resolvedPath
}

/**
 * Resolve a file inside `<rootDir>/public/images/<blog|experiences>/`.
 * Called without a filename returns the media root directory itself (used
 * for listing). The `destination` parameter defaults to `blog` for backward
 * compatibility with blog-only callers.
 */
export function resolveSafeMediaPath(
  filename?: string,
  destination: MediaDestination = 'blog'
): string {
  if (destination !== 'blog' && destination !== 'experiences') {
    throw guardError(
      400,
      'INVALID_DESTINATION',
      'Destination must be strictly one of: blog, experiences.'
    )
  }
  const safeMediaRoot = mediaRoot(destination)
  if (filename == null || filename === '') return safeMediaRoot
  if (typeof filename !== 'string' || filename.length > MAX_FILENAME_LENGTH) {
    throw guardError(400, 'INVALID_FILENAME', 'Media filename is invalid.')
  }
  if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    throw guardError(400, 'INVALID_FILENAME', 'Media filename must not contain path separators.')
  }
  if (path.basename(filename) !== filename || !MEDIA_FILENAME_PATTERN.test(filename)) {
    throw guardError(400, 'INVALID_FILENAME', 'Media filename contains forbidden characters.')
  }
  const resolvedPath = path.resolve(safeMediaRoot, filename)
  if (!isWithin(safeMediaRoot, resolvedPath)) {
    throw guardError(403, 'PATH_TRAVERSAL', 'Resolved media path escapes the allowed media root.')
  }
  return resolvedPath
}

export type AdminDataConfigKey =
  | 'currencyConfig'
  | 'siteConfig'
  | 'categoriesConfig'
  | 'seoConfig'

export const ALLOWED_DATA_CONFIG_KEYS: readonly AdminDataConfigKey[] = [
  'currencyConfig',
  'siteConfig',
  'categoriesConfig',
  'seoConfig',
] as const

const REPO_CONTENT_PATH_RE =
  /^content\/(ar|en|fr)\/(blog|experiences|shop)\/([A-Za-z0-9][A-Za-z0-9_-]*)\.md$/
const REPO_DATA_PATH_RE =
  /^data\/(currencyConfig|siteConfig|categoriesConfig|seoConfig)\.json$/
const REPO_LLMS_PATH_RE = /^public\/(llms|llms-full)\.txt$/
const ALLOWED_EXTENDED_CONTENT_DIRS = new Set(['blog', 'experiences', 'shop'])

/** Build canonical repo-relative path for a localized markdown document. */
export function repoRelativeContentPath(
  locale: string,
  slug: string,
  contentType: AdminContentType | 'shop' = 'blog'
): string {
  assertValidLocale(locale)
  assertValidSlug(slug)
  const dir = contentType === 'shop' ? 'shop' : contentDirFor(contentType)
  if (!ALLOWED_EXTENDED_CONTENT_DIRS.has(dir)) {
    throw guardError(400, 'INVALID_TYPE', 'Content directory is not allowed.')
  }
  return assertSafeRepoPath(`content/${locale}/${dir}/${slug}.md`)
}

/** Build canonical repo-relative path for an editable JSON data config. */
export function repoRelativeDataPath(key: AdminDataConfigKey): string {
  if (!ALLOWED_DATA_CONFIG_KEYS.includes(key)) {
    throw guardError(403, 'PATH_FORBIDDEN', `Data config key "${String(key)}" is not whitelisted.`)
  }
  return assertSafeRepoPath(`data/${key}.json`)
}

/**
 * Resolve `<rootDir>/data/<configKey>.json` strictly inside the repo `data/`
 * folder. Only `currencyConfig` and `siteConfig` are writable via Admin Studio.
 */
export function resolveSafeDataPath(key: AdminDataConfigKey): string {
  const rel = repoRelativeDataPath(key)
  const root = findProjectRoot()
  const safeDataRoot = path.resolve(root, 'data')
  const resolved = path.resolve(root, rel)
  if (!isWithin(safeDataRoot, resolved)) {
    throw guardError(403, 'PATH_TRAVERSAL', 'Resolved data path escapes allowed data root.')
  }
  return resolved
}

/** Fast boolean predicate checking whether a repo-relative path is writable. */
export function isRepoPathAllowed(repoPath: string): boolean {
  if (typeof repoPath !== 'string' || repoPath === '' || repoPath.length > 260) return false
  if (
    repoPath.includes('\0') ||
    repoPath.includes('\\') ||
    repoPath.includes('..') ||
    repoPath.startsWith('/') ||
    /^[A-Za-z]:/.test(repoPath)
  ) {
    return false
  }
  return (
    REPO_CONTENT_PATH_RE.test(repoPath) ||
    REPO_DATA_PATH_RE.test(repoPath) ||
    REPO_LLMS_PATH_RE.test(repoPath)
  )
}

/**
 * Strictly enforce the repo-relative writable whitelist. Blocks all attempts
 * to access config files, server sources, dotfiles, or parent directories with
 * HTTP 403 (`PATH_FORBIDDEN`).
 */
export function assertSafeRepoPath(repoPath: string): string {
  if (typeof repoPath !== 'string' || repoPath.trim() === '') {
    throw guardError(400, 'INVALID_PATH', 'Repository path must be a non-empty string.')
  }
  const normalized = repoPath.trim()
  if (
    normalized.includes('\0') ||
    normalized.includes('\\') ||
    normalized.includes('..') ||
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.includes('://')
  ) {
    throw guardError(403, 'PATH_FORBIDDEN', `Forbidden path syntax: ${normalized}`)
  }
  if (!isRepoPathAllowed(normalized)) {
    throw guardError(
      403,
      'PATH_FORBIDDEN',
      `Path "${normalized}" is outside the CMS Studio whitelist.`
    )
  }
  return normalized
}

export type ImageFolderKey = 'blog' | 'experiences' | 'shop'

export const ALLOWED_IMAGE_FOLDERS: readonly ImageFolderKey[] = [
  'blog',
  'experiences',
  'shop',
] as const

const REPO_IMAGE_PATH_RE =
  /^public\/images\/(blog|experiences|shop)\/([a-z0-9][a-z0-9_-]*)\.(webp|jpe?g|png|avif)$/

/** Normalize image folder key (`blog` | `experiences` | `shop`). */
export function normalizeImageFolderKey(raw: unknown): ImageFolderKey {
  if (raw == null || raw === '') return 'experiences'
  if (raw === 'blog' || raw === 'experiences' || raw === 'shop') return raw
  throw guardError(
    400,
    'INVALID_DESTINATION',
    'Destination must be strictly one of: blog, experiences, shop.'
  )
}

/** Predicate checking whether a repo-relative path is an allowed binary image upload target. */
export function isImageRepoPathAllowed(repoPath: string): boolean {
  if (typeof repoPath !== 'string' || repoPath === '' || repoPath.length > 260) return false
  if (
    repoPath.includes('\0') ||
    repoPath.includes('\\') ||
    repoPath.includes('..') ||
    repoPath.startsWith('/') ||
    /^[A-Za-z]:/.test(repoPath)
  ) {
    return false
  }
  return REPO_IMAGE_PATH_RE.test(repoPath)
}

/**
 * Strictly enforce writable image upload paths under `public/images/{blog,experiences,shop}/`.
 * Blocks `.svg`, `.html`, `.js`, traversal `..`, uppercase/unsafe characters, and paths
 * outside `public/images/` with HTTP 403 (`PATH_FORBIDDEN`).
 */
export function assertSafeImageRepoPath(repoPath: string): string {
  if (typeof repoPath !== 'string' || repoPath.trim() === '') {
    throw guardError(400, 'INVALID_PATH', 'Image repository path must be a non-empty string.')
  }
  const normalized = repoPath.trim()
  if (
    normalized.includes('\0') ||
    normalized.includes('\\') ||
    normalized.includes('..') ||
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.includes('://')
  ) {
    throw guardError(403, 'PATH_FORBIDDEN', `Forbidden image path syntax: ${normalized}`)
  }
  if (!isImageRepoPathAllowed(normalized)) {
    throw guardError(
      403,
      'PATH_FORBIDDEN',
      `Image path "${normalized}" is forbidden. Only public/images/{blog,experiences,shop}/[a-z0-9-_]+.(webp|jpg|jpeg|png|avif) are allowed.`
    )
  }
  return normalized
}

/** Construct a validated `public/images/<folder>/<filename>` repo path. */
export function repoRelativeImagePath(destination: ImageFolderKey, filename: string): string {
  normalizeImageFolderKey(destination)
  return assertSafeImageRepoPath(`public/images/${destination}/${filename}`)
}

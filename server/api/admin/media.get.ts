import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { requireAdminSession } from '../../utils/admin/auth'
import { optimizeCloudinaryUrl } from '../../utils/admin/cloudinary'
import { sendAdminError } from '../../utils/admin/endpointHelpers'
import { getAdminMediaAdapter, getMediaHealthStatus } from '../../utils/admin/media'
import type { MediaItem } from '../../utils/admin/media/types'
import { contentRoot, type ImageFolderKey } from '../../utils/admin/pathGuard'

const CLOUDINARY_RE = /https:\/\/res\.cloudinary\.com\/[^\s"'\)\]]+/g
const MAX_LEGACY_CLOUDINARY_ITEMS = 200

function normalizeFolderFilter(raw: unknown): ImageFolderKey | 'all' {
  if (raw === 'blog' || raw === 'experiences' || raw === 'shop') return raw
  return 'all'
}

async function collectMarkdownFiles(dir: string, out: string[]): Promise<void> {
  let entries: string[] = []
  try {
    entries = await readdir(dir)
  } catch {
    return
  }
  for (const entry of entries) {
    const full = path.join(dir, entry)
    let info: { isDirectory(): boolean; isFile(): boolean }
    try {
      info = await stat(full)
    } catch {
      continue
    }
    if (info.isDirectory()) {
      await collectMarkdownFiles(full, out)
    } else if (info.isFile() && entry.endsWith('.md')) {
      out.push(full)
    }
  }
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const query = getQuery(event)
    const folderFilter = normalizeFolderFilter(
      Array.isArray(query.folder) ? query.folder[0] : query.folder
    )

    const adapter = getAdminMediaAdapter(event)
    const health = getMediaHealthStatus(event)
    const primaryItems = await adapter.list(folderFilter)

    // Preserve discovery of legacy Cloudinary URLs embedded inside markdown files
    // when browsing locally with "All Media" so existing assets stay selectable.
    const legacyCloudinary: MediaItem[] = []
    if (folderFilter === 'all' && adapter.mode === 'local') {
      const seen = new Set(primaryItems.map((i) => i.url))
      const mdFiles: string[] = []
      await collectMarkdownFiles(contentRoot(), mdFiles)
      for (const file of mdFiles) {
        let raw = ''
        try {
          raw = await readFile(file, 'utf8')
        } catch {
          continue
        }
        for (const match of raw.match(CLOUDINARY_RE) ?? []) {
          const url = optimizeCloudinaryUrl(match.replace(/[.,;:!?]+$/, ''))
          if (seen.has(url) || legacyCloudinary.length >= MAX_LEGACY_CLOUDINARY_ITEMS) continue
          seen.add(url)
          const leaf = url.split('?')[0].split('/').pop() ?? url
          legacyCloudinary.push({
            filename: leaf,
            url,
            previewUrl: url,
            isLocal: false,
            storage: 'cloudinary',
          })
        }
      }
      legacyCloudinary.sort((a, b) => a.filename.localeCompare(b.filename))
    }

    const combined = [...primaryItems, ...legacyCloudinary]

    return {
      success: true,
      data: combined,
      meta: {
        mediaMode: health.mode,
        mediaLabel: health.label,
        cloudinaryConfigured: health.cloudinaryConfigured,
        cloudinaryCloudName: health.cloudName,
        maxUploadBytes: health.maxUploadBytes,
        r2Ready: health.r2Ready,
        repo: health.repo,
        branch: health.branch,
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'media.get')
  }
})

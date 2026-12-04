import { mapWithConcurrency } from '../endpointHelpers'
import { extForDetectedFormat, sanitizeImageBasename } from '../mediaName'
import {
  ALLOWED_IMAGE_FOLDERS,
  assertSafeImageRepoPath,
  repoRelativeImagePath,
  type ImageFolderKey,
} from '../pathGuard'
import { createGitHubClient, encodeRepoPath } from '../storage/githubClient'
import { createStorageError } from '../storage/types'
import type {
  AdminMediaAdapter,
  MediaItem,
  MediaUploadInput,
  MediaUploadOutput,
} from './types'

export interface GitHubMediaConfig {
  token: string
  repo: string
  branch?: string
  apiBaseUrl?: string
  timeoutMs?: number
}

const RASTER_IMAGE_RE = /\.(webp|jpe?g|png|avif)$/i

export function createGitHubMediaAdapter(config: GitHubMediaConfig): AdminMediaAdapter {
  const gh = createGitHubClient(config)

  async function listFolderEntries(destination: ImageFolderKey): Promise<
    Array<{ name: string; path: string; sha: string; size?: number; download_url?: string | null }>
  > {
    const repoDir = `public/images/${destination}`
    try {
      const res = await gh.request<
        | Array<{
            name: string
            path: string
            sha: string
            size?: number
            type: string
            download_url?: string | null
          }>
        | { type: string }
      >(`/contents/${encodeRepoPath(repoDir)}?ref=${gh.encodedBranch}`, {}, `media-list:${destination}`)
      if (!Array.isArray(res)) return []
      return res
        .filter((item) => item.type === 'file' && RASTER_IMAGE_RE.test(item.name))
        .sort((a, b) => a.name.localeCompare(b.name))
    } catch (err) {
      if ((err as { statusCode?: number })?.statusCode === 404) return []
      throw err
    }
  }

  return {
    mode: 'github',

    /**
     * Commit binary image bytes directly into `public/images/{destination}/{name}.{ext}`
     * as raw Base64 using GitHub's Git Data API (zero paid third-party media host).
     */
    async upload(input: MediaUploadInput): Promise<MediaUploadOutput> {
      const ext = extForDetectedFormat(input.detectedFormat)
      const base = sanitizeImageBasename(
        input.suggestedName?.trim() ? input.suggestedName : input.originalName
      )

      const existingFiles = await listFolderEntries(input.destination)
      const takenNames = new Set(existingFiles.map((f) => f.name.toLowerCase()))

      let filename = `${base}.${ext}`
      let counter = 2
      while (takenNames.has(filename.toLowerCase())) {
        filename = `${base}-${counter}.${ext}`
        counter += 1
        if (counter > 1000) {
          throw createStorageError(409, 'NAME_EXHAUSTED', 'Could not allocate a free filename.')
        }
      }

      const repoPath = assertSafeImageRepoPath(
        repoRelativeImagePath(input.destination, filename)
      )

      const commit = await gh.commitTreeChanges(
        [
          {
            path: repoPath,
            base64Content: input.bytes.toString('base64'),
            action: 'upsert',
          },
        ],
        `media(cms): upload ${filename} [${input.destination}]`
      )

      const rawPreviewUrl = `https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.name)}/${gh.encodedBranch}/${repoPath}`

      return {
        url: `/images/${input.destination}/${filename}`,
        previewUrl: rawPreviewUrl,
        repoPath,
        filename,
        destination: input.destination,
        folder: input.destination,
        bytes: input.bytes.length,
        storage: 'github',
        commitSha: commit.commitSha,
        shortSha: commit.shortSha,
        commitUrl: commit.commitUrl,
        pendingRebuild: true,
      }
    },

    async list(folderFilter: ImageFolderKey | 'all'): Promise<MediaItem[]> {
      const targets = folderFilter === 'all' ? ALLOWED_IMAGE_FOLDERS : [folderFilter]
      const perFolder = await mapWithConcurrency(targets, 3, async (destination) => {
        const files = await listFolderEntries(destination)
        return files.map((file): MediaItem => ({
          filename: file.name,
          url: `/images/${destination}/${file.name}`,
          previewUrl:
            file.download_url ||
            `https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.name)}/${gh.encodedBranch}/public/images/${destination}/${file.name}`,
          isLocal: false,
          storage: 'github',
          destination,
          folder: destination,
          sha: file.sha,
          bytes: file.size,
        }))
      })

      return perFolder.flat()
    },
  }
}

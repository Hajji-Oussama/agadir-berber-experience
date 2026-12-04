import { access, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { extForDetectedFormat, sanitizeImageBasename } from '../mediaName'
import {
  ALLOWED_IMAGE_FOLDERS,
  assertSafeImageRepoPath,
  findProjectRoot,
  repoRelativeImagePath,
  type ImageFolderKey,
} from '../pathGuard'
import { createStorageError } from '../storage/types'
import type {
  AdminMediaAdapter,
  MediaItem,
  MediaUploadInput,
  MediaUploadOutput,
} from './types'

const RASTER_IMAGE_RE = /\.(webp|jpe?g|png|avif)$/i

export function createLocalMediaAdapter(): AdminMediaAdapter {
  const root = findProjectRoot()

  return {
    mode: 'local',

    async upload(input: MediaUploadInput): Promise<MediaUploadOutput> {
      const ext = extForDetectedFormat(input.detectedFormat)
      const base = sanitizeImageBasename(
        input.suggestedName?.trim() ? input.suggestedName : input.originalName
      )

      let candidate = `${base}.${ext}`
      let repoPath = repoRelativeImagePath(input.destination, candidate)
      let absPath = path.resolve(root, repoPath)

      await mkdir(path.dirname(absPath), { recursive: true })

      let counter = 2
      for (;;) {
        try {
          await access(absPath)
          candidate = `${base}-${counter}.${ext}`
          repoPath = repoRelativeImagePath(input.destination, candidate)
          absPath = path.resolve(root, repoPath)
          counter += 1
          if (counter > 1000) {
            throw createStorageError(409, 'NAME_EXHAUSTED', 'Could not allocate a free image filename.')
          }
        } catch (err) {
          if ((err as { statusCode?: number })?.statusCode === 409) throw err
          break
        }
      }

      assertSafeImageRepoPath(repoPath)
      await writeFile(absPath, input.bytes)

      return {
        url: `/images/${input.destination}/${candidate}`,
        repoPath,
        filename: candidate,
        destination: input.destination,
        folder: input.destination,
        bytes: input.bytes.length,
        storage: 'local',
        pendingRebuild: false,
      }
    },

    async list(folderFilter: ImageFolderKey | 'all'): Promise<MediaItem[]> {
      const targets = folderFilter === 'all' ? ALLOWED_IMAGE_FOLDERS : [folderFilter]
      const items: MediaItem[] = []

      for (const destination of targets) {
        const dir = path.resolve(root, 'public', 'images', destination)
        let files: string[] = []
        try {
          files = await readdir(dir)
        } catch {
          continue
        }
        for (const file of files.filter((f) => RASTER_IMAGE_RE.test(f)).sort()) {
          let bytes: number | undefined
          try {
            const info = await stat(path.join(dir, file))
            if (!info.isFile()) continue
            bytes = info.size
          } catch {
            continue
          }
          items.push({
            filename: file,
            url: `/images/${destination}/${file}`,
            isLocal: true,
            storage: 'local',
            destination,
            folder: destination,
            bytes,
          })
        }
      }

      return items
    },
  }
}

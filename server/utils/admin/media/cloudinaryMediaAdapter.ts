import type { H3Event } from 'h3'
import {
  listCloudinaryMedia,
  uploadToCloudinary,
} from '../cloudinary'
import { ALLOWED_IMAGE_FOLDERS, type ImageFolderKey } from '../pathGuard'
import type {
  AdminMediaAdapter,
  MediaItem,
  MediaUploadInput,
  MediaUploadOutput,
} from './types'

export function createCloudinaryMediaAdapter(event?: H3Event): AdminMediaAdapter {
  return {
    mode: 'cloudinary',

    async upload(input: MediaUploadInput): Promise<MediaUploadOutput> {
      const uploaded = await uploadToCloudinary(
        {
          bytes: input.bytes,
          mime: input.mime,
          originalName: input.originalName,
          suggestedName: input.suggestedName,
          destination: input.destination,
        },
        event
      )

      return {
        url: uploaded.url,
        previewUrl: uploaded.url,
        filename: uploaded.filename,
        destination: uploaded.destination,
        folder: uploaded.folder,
        bytes: uploaded.bytes,
        storage: 'cloudinary',
        width: uploaded.width,
        height: uploaded.height,
        publicId: uploaded.publicId,
        pendingRebuild: false,
      }
    },

    async list(folderFilter: ImageFolderKey | 'all'): Promise<MediaItem[]> {
      const targetFolders = folderFilter === 'all' ? 'all' : folderFilter
      const resources = await listCloudinaryMedia(targetFolders, event)
      return resources
        .filter((r) => ALLOWED_IMAGE_FOLDERS.includes(r.destination))
        .map((r) => ({
          filename: r.filename,
          url: r.url,
          previewUrl: r.url,
          isLocal: false,
          storage: 'cloudinary',
          destination: r.destination,
          folder: r.folder,
          width: r.width,
          height: r.height,
          bytes: r.bytes,
        }))
    },
  }
}

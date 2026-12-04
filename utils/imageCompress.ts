export interface ImageCompressionOptions {
  maxWidth?: number
  quality?: number
  maxBytes?: number
}

export interface CompressedImageResult {
  file: File
  originalBytes: number
  compressedBytes: number
  width: number
  height: number
  convertedToWebp: boolean
  summaryLabel: string
}

const DEFAULT_MAX_WIDTH = 1600
const DEFAULT_QUALITY = 0.82
export const CLIENT_MAX_UPLOAD_BYTES = 4 * 1024 * 1024 // 4 MiB (< Vercel 4.5 MiB limit)

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function replaceExt(name: string, ext: string): string {
  const stem = name.replace(/\.[^.]+$/, '') || 'image'
  return `${stem}.${ext}`
}

async function decodeImageDimensions(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup?: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw(ctx, w, h) {
        ctx.drawImage(bitmap, 0, 0, w, h)
      },
      cleanup() {
        bitmap.close()
      },
    }
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Failed to decode selected image.'))
      el.src = objectUrl
    })
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw(ctx, w, h) {
        ctx.drawImage(img, 0, 0, w, h)
      },
      cleanup() {
        URL.revokeObjectURL(objectUrl)
      },
    }
  } catch (err) {
    URL.revokeObjectURL(objectUrl)
    throw err
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality)
    } catch {
      resolve(null)
    }
  })
}

/**
 * Browser Canvas compressor targeting <=1600px wide WebP (quality 0.82).
 * Keeps zero heavy npm dependencies and falls back safely if WebP encoding
 * is unavailable or does not improve file size on already-tiny `.webp` images.
 */
export async function compressImageToWebP(
  file: File,
  options: ImageCompressionOptions = {}
): Promise<CompressedImageResult> {
  const maxWidth = options.maxWidth ?? DEFAULT_MAX_WIDTH
  const quality = options.quality ?? DEFAULT_QUALITY
  const maxBytes = options.maxBytes ?? CLIENT_MAX_UPLOAD_BYTES

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      file,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: 0,
      height: 0,
      convertedToWebp: file.type === 'image/webp',
      summaryLabel: `${formatBytesCompact(file.size)}`,
    }
  }

  const source = await decodeImageDimensions(file)
  try {
    let targetW = source.width || maxWidth
    let targetH = source.height || maxWidth

    if (targetW > maxWidth && targetW > 0) {
      targetH = Math.max(1, Math.round((targetH * maxWidth) / targetW))
      targetW = maxWidth
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return {
        file,
        originalBytes: file.size,
        compressedBytes: file.size,
        width: source.width,
        height: source.height,
        convertedToWebp: file.type === 'image/webp',
        summaryLabel: `${formatBytesCompact(file.size)}`,
      }
    }

    source.draw(ctx, targetW, targetH)

    let blob = await canvasToBlob(canvas, 'image/webp', quality)
    let encodedMime = blob?.type || ''

    // If still oversized for serverless 4 MiB ceiling, do a stronger second pass.
    if (blob && blob.size > maxBytes && targetW > 1280) {
      const retryW = 1280
      const retryH = Math.max(1, Math.round((targetH * retryW) / targetW))
      canvas.width = retryW
      canvas.height = retryH
      const retryCtx = canvas.getContext('2d')
      if (retryCtx) {
        source.draw(retryCtx, retryW, retryH)
        const smaller = await canvasToBlob(canvas, 'image/webp', 0.72)
        if (smaller && smaller.size < blob.size) {
          blob = smaller
          targetW = retryW
          targetH = retryH
          encodedMime = blob.type
        }
      }
    }

    const supportsWebP = Boolean(blob && encodedMime === 'image/webp')

    if (supportsWebP && blob) {
      // Keep original file if it was already small compliant WebP and resize wasn't needed.
      if (file.type === 'image/webp' && source.width <= maxWidth && blob.size >= file.size) {
        return {
          file,
          originalBytes: file.size,
          compressedBytes: file.size,
          width: source.width,
          height: source.height,
          convertedToWebp: true,
          summaryLabel: `${formatBytesCompact(file.size)} WebP`,
        }
      }

      const outFile = new File([blob], replaceExt(file.name, 'webp'), {
        type: 'image/webp',
        lastModified: Date.now(),
      })

      return {
        file: outFile,
        originalBytes: file.size,
        compressedBytes: outFile.size,
        width: targetW,
        height: targetH,
        convertedToWebp: true,
        summaryLabel: `${formatBytesCompact(file.size)} → ${formatBytesCompact(outFile.size)} WebP`,
      }
    }

    // Safe fallback if browser lacks WebP canvas encoder: resized JPEG.
    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.84)
    if (jpegBlob && (jpegBlob.size < file.size || source.width > maxWidth)) {
      const outFile = new File([jpegBlob], replaceExt(file.name, 'jpg'), {
        type: 'image/jpeg',
        lastModified: Date.now(),
      })
      return {
        file: outFile,
        originalBytes: file.size,
        compressedBytes: outFile.size,
        width: targetW,
        height: targetH,
        convertedToWebp: false,
        summaryLabel: `${formatBytesCompact(file.size)} → ${formatBytesCompact(outFile.size)} JPEG`,
      }
    }

    return {
      file,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: source.width,
      height: source.height,
      convertedToWebp: file.type === 'image/webp',
      summaryLabel: `${formatBytesCompact(file.size)}`,
    }
  } finally {
    source.cleanup?.()
  }
}

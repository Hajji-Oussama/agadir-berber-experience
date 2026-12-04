/**
 * Shared image-filename sanitizer & binary magic-byte validator for admin uploads.
 *
 * Enforces:
 * - 4 MiB ceiling (safely beneath Vercel's 4.5 MiB serverless payload limit)
 * - Clean lowercase kebab-case `.webp` (or validated raster format) filenames
 * - Real binary magic-byte verification (rejects spoofed .svg / .html / .js payloads)
 */

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024 // 4 MiB (< Vercel 4.5 MiB cap)

export type DetectedImageFormat = 'webp' | 'jpeg' | 'png' | 'avif'

export const ALLOWED_UPLOAD_MIMES: readonly string[] = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/avif',
  // Some browsers / multipart clients send generic octet-stream; magic bytes verify real payload.
  'application/octet-stream',
]

export const ALLOWED_UPLOAD_EXTENSIONS: readonly string[] = [
  'webp',
  'jpg',
  'jpeg',
  'png',
  'avif',
]

const KEBAB_NAME_RE = /^[a-z0-9_-]+$/

export function mimeForDetectedFormat(format: DetectedImageFormat): string {
  switch (format) {
    case 'webp':
      return 'image/webp'
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'avif':
      return 'image/avif'
  }
}

export function extForDetectedFormat(format: DetectedImageFormat): string {
  return format === 'jpeg' ? 'jpg' : format
}

/**
 * Inspect leading binary header bytes to identify authentic raster images.
 * Rejects SVG/HTML/JS/executable/unknown payloads even if extension or MIME is spoofed.
 */
export function detectImageMagicBytes(bytes: Uint8Array | Buffer): DetectedImageFormat | null {
  if (!bytes || bytes.length < 12) {
    // Allow 3+ byte JPEG minimum check only up to realistic tiny images (>= 4 bytes),
    // though real raster files always exceed 12 bytes.
    if (bytes && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'jpeg'
    }
    return null
  }

  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)

  // WEBP: "RIFF" + 4 byte size + "WEBP"
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return 'webp'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png'
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg'
  }

  // AVIF / ISOBMFF container: bytes 4..8 == "ftyp", bytes 8..12 == "avif" | "avis"
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12).toLowerCase()
    if (brand === 'avif' || brand === 'avis') {
      return 'avif'
    }
    // Check compatible brands inside ftyp box (first 32 bytes) when major brand is mif1
    if (brand === 'mif1') {
      const boxLimit = Math.min(buf.length, Math.max(16, buf.readUInt32BE(0)))
      const brandsSlice = buf.toString('ascii', 12, Math.min(boxLimit, 64)).toLowerCase()
      if (brandsSlice.includes('avif') || brandsSlice.includes('avis')) {
        return 'avif'
      }
    }
  }

  return null
}

/**
 * Strip the extension, transliterate to ASCII, lowercase, and collapse every
 * run of non-alphanumeric characters into a single hyphen.
 * `womanInTheHors.jpg` -> `woman-in-the-hors`
 */
export function sanitizeImageBasename(raw: string): string {
  const withoutExt = raw.split('?')[0].replace(/\.[a-z0-9]+$/i, '')
  const ascii = withoutExt
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^ -~]/g, '')
    .toLowerCase()
  const kebab = ascii
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
  return kebab === '' ? 'image' : kebab.slice(0, 120)
}

/** Full compliant filename: kebab-case basename with validated extension (defaults `.webp`). */
export function sanitizeImageFilename(raw: string, ext = 'webp'): string {
  const cleanExt = ALLOWED_UPLOAD_EXTENSIONS.includes(ext.toLowerCase()) ? ext.toLowerCase() : 'webp'
  return `${sanitizeImageBasename(raw)}.${cleanExt}`
}

/** True when the filename is lowercase `[a-z0-9_-]` ending in `.webp`. */
export function isCompliantImageFilename(filename: string): boolean {
  if (!filename.endsWith('.webp')) return false
  const base = filename.slice(0, -'.webp'.length)
  return base.length > 0 && KEBAB_NAME_RE.test(base)
}

export function extensionOf(filename: string): string {
  const tail = filename.split('?')[0].split('/').pop() ?? ''
  const dot = tail.lastIndexOf('.')
  return dot === -1 ? '' : tail.slice(dot + 1).toLowerCase()
}

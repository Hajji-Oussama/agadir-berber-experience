export interface DetectedMdcComponent {
  id: string
  tag: string
  label: string
  attrs: Record<string, string>
  start: number
  end: number
  raw: string
}

const SUPPORTED_INLINE_TAGS = new Set([
  'price',
  'booking-card',
  'group-promo',
  'info-alert',
  'quick-answer',
  'map-embed',
  'social-embed',
  'trust-badges',
  'share-buttons',
  'image-gallery',
])

const TAG_LABELS: Record<string, string> = {
  price: 'Price',
  'booking-card': 'Booking Card',
  'group-promo': 'Group Promo',
  'info-alert': 'Info Alert',
  'quick-answer': 'Quick Answer',
  'map-embed': 'Map Embed',
  'social-embed': 'Social Embed',
  'trust-badges': 'Trust Badges',
  'share-buttons': 'Share Buttons',
  'image-gallery': 'Image Gallery',
  'comparison-table': 'Comparison Table',
}

/** Parse `{key="val" :num="50"}` attribute string into a clean string map. */
export function parseMdcAttrs(attrSrc: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  if (!attrSrc) return attrs
  const attrRe = /(:?[A-Za-z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  let match: RegExpExecArray | null
  while ((match = attrRe.exec(attrSrc)) !== null) {
    const rawKey = match[1].replace(/^:/, '')
    attrs[rawKey] = match[2] ?? match[3] ?? ''
  }
  return attrs
}

/**
 * Detect supported inline MDC tags (`:tag{...}` or `:tag`) inside a markdown
 * document so the CMS Studio can offer 1-click visual editing without raw syntax.
 */
export function detectMdcComponents(markdown: string): DetectedMdcComponent[] {
  if (typeof markdown !== 'string' || markdown.trim() === '') return []
  const results: DetectedMdcComponent[] = []

  // Match `:tag-name` optionally followed by `{...}` on a single line.
  const inlineRe = /(^|\s):([a-z][a-z0-9-]*)(?:\{([^\n}]*)\})?/gm
  let m: RegExpExecArray | null
  while ((m = inlineRe.exec(markdown)) !== null) {
    const tag = m[2]
    if (!SUPPORTED_INLINE_TAGS.has(tag)) continue
    const leadingLen = m[1].length
    const start = m.index + leadingLen
    const raw = markdown.slice(start, inlineRe.lastIndex)
    const attrs = parseMdcAttrs(m[3] ?? '')
    const previewHint =
      attrs.title || attrs.mad || attrs.min || attrs.platform || attrs.link || ''
    results.push({
      id: `${tag}-${start}`,
      tag,
      label: previewHint
        ? `${TAG_LABELS[tag] ?? tag}: ${String(previewHint).slice(0, 24)}`
        : (TAG_LABELS[tag] ?? tag),
      attrs,
      start,
      end: inlineRe.lastIndex,
      raw,
    })
  }

  return results
}

/**
 * Pure price-synchronization helpers shared across Admin CMS preview & atomic
 * server updates. Keeps markdown tables, `:booking-card`, and `:price` tags
 * consistent with official experience MAD prices without mutating non-price
 * numbers such as durations (`2 hours`), years (`2026`), or discounts.
 */

export interface PriceUpdateSpec {
  slug: string
  oldPrice: number | null
  newPrice: number
}

export interface SyncReplacementStats {
  tableReplacements: number
  bookingCardReplacements: number
  priceTagReplacements: number
  blogBookingCardReplacements: number
}

export interface SyncMarkdownResult {
  body: string
  changed: boolean
  stats: SyncReplacementStats
}

const MAD_UNIT_RE_SRC = '(?:MAD|DH|Dhs|درهم(?:اً|ا)?|د\\.م\\.?)'
const BOOKING_CARD_RE = /:booking-card\{([^}]*)\}/g
const PRICE_TAG_RE = /:price\{([^}]*)\}/g
const LINK_ATTR_RE = /\blink\s*=\s*(["'])([^"']*)\1/
const PRICE_ATTR_RE = /\bprice\s*=\s*(["'])([^"']*)\1/
const MAD_ATTR_RE = /\bmad\s*=\s*(["'])([^"']*)\1/

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseNumericMad(raw: string): number | null {
  const match = raw.match(/\b(\d{1,6})\b/)
  if (!match) return null
  const n = Number(match[1])
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Sync an experience markdown body (table rows, `:booking-card` props, and
 * `:price{mad="..."}` tags) from `oldPrice` to `newPrice`.
 */
export function syncExperienceBodyPrices(
  rawBody: string,
  oldPrice: number | null,
  newPrice: number
): SyncMarkdownResult {
  const stats: SyncReplacementStats = {
    tableReplacements: 0,
    bookingCardReplacements: 0,
    priceTagReplacements: 0,
    blogBookingCardReplacements: 0,
  }

  let body = rawBody

  // 1. Update Markdown table cells containing `<oldPrice> <MAD unit>`.
  if (oldPrice !== null && Number.isFinite(oldPrice) && oldPrice > 0 && oldPrice !== newPrice) {
    const exactOld = escapeRegExp(String(Math.round(oldPrice)))
    const tablePriceRe = new RegExp(
      `(^|[^\\d.])${exactOld}(\\s*${MAD_UNIT_RE_SRC})(?![0-9])`,
      'gi'
    )
    const lines = body.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (!line.trim().startsWith('|')) continue
      const updatedLine = line.replace(tablePriceRe, (_m, prefix: string, unit: string) => {
        stats.tableReplacements += 1
        return `${prefix}${newPrice}${unit}`
      })
      lines[i] = updatedLine
    }
    body = lines.join('\n')
  }

  // 2. Update `:booking-card{... price="..." ...}` inside the experience page.
  body = body.replace(BOOKING_CARD_RE, (full, attrs: string) => {
    const priceMatch = attrs.match(PRICE_ATTR_RE)
    if (!priceMatch) return full
    const existingMad = parseNumericMad(priceMatch[2])
    if (existingMad === newPrice) return full
    if (
      oldPrice !== null &&
      existingMad !== null &&
      existingMad !== Math.round(oldPrice)
    ) {
      return full
    }
    stats.bookingCardReplacements += 1
    const nextAttrs = attrs.replace(PRICE_ATTR_RE, (_pm, quote: string) => {
      return `price=${quote}${newPrice} MAD${quote}`
    })
    return `:booking-card{${nextAttrs}}`
  })

  // 3. Update `:price{mad="..."}` tokens matching `oldPrice`.
  if (oldPrice !== null && Number.isFinite(oldPrice) && oldPrice > 0 && oldPrice !== newPrice) {
    body = body.replace(PRICE_TAG_RE, (full, attrs: string) => {
      const madMatch = attrs.match(MAD_ATTR_RE)
      if (!madMatch) return full
      const existingMad = parseNumericMad(madMatch[2])
      if (existingMad !== Math.round(oldPrice)) return full
      stats.priceTagReplacements += 1
      const nextAttrs = attrs.replace(MAD_ATTR_RE, (_mm, quote: string) => {
        return `mad=${quote}${newPrice}${quote}`
      })
      return `:price{${nextAttrs}}`
    })
  }

  return {
    body,
    changed: body !== rawBody,
    stats,
  }
}

/**
 * Sync `:booking-card{... link="/[locale]/experiences/<slug>" price="..." ...}`
 * inside blog articles when experience catalog prices change.
 */
export function syncBlogBookingCards(
  rawBody: string,
  priceBySlug: Map<string, number>
): SyncMarkdownResult {
  const stats: SyncReplacementStats = {
    tableReplacements: 0,
    bookingCardReplacements: 0,
    priceTagReplacements: 0,
    blogBookingCardReplacements: 0,
  }

  const body = rawBody.replace(BOOKING_CARD_RE, (full, attrs: string) => {
    const linkMatch = attrs.match(LINK_ATTR_RE)
    const priceMatch = attrs.match(PRICE_ATTR_RE)
    if (!linkMatch || !priceMatch) return full

    const expPathMatch = linkMatch[2].match(/\/(?:ar|en|fr)\/experiences\/([a-z0-9-]+)(?:[/?#]|$)/i)
    if (!expPathMatch) return full

    const slug = expPathMatch[1].toLowerCase()
    const targetMad = priceBySlug.get(slug)
    if (targetMad === undefined) return full

    const existingMad = parseNumericMad(priceMatch[2])
    if (existingMad === targetMad) return full

    stats.blogBookingCardReplacements += 1
    const nextAttrs = attrs.replace(PRICE_ATTR_RE, (_pm, quote: string) => {
      return `price=${quote}${targetMad} MAD${quote}`
    })
    return `:booking-card{${nextAttrs}}`
  })

  return {
    body,
    changed: body !== rawBody,
    stats,
  }
}

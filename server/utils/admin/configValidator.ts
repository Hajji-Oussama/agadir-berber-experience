import type { AdminDataConfigKey } from './pathGuard'

export interface CurrencyConfigShape {
  baseCurrency: 'MAD'
  defaultDisplay: 'MAD' | 'EUR' | 'USD'
  rates: {
    MAD: number
    EUR: number
    USD: number
  }
  symbols: {
    MAD: string
    EUR: string
    USD: string
  }
  groupDiscountMad?: number
  groupMinSize?: number
}

export interface SiteConfigShape {
  brandName?: string
  phone?: string
  address?: string
  whatsappGreeting?: string
  pickupAreas?: string[]
  whatsapp: {
    number: string
  }
  email: {
    primary: string
    alternate: string
  }
  social: {
    instagram: string
    facebook: string
    youtube: string
    tiktok?: string
    tripadvisor?: string
  }
  map: {
    url: string
    embedUrl: string
  }
  website: string
}

export interface CategoryItemShape {
  slug: string
  labels: {
    en: string
    fr: string
    ar: string
  }
  isMotorized?: boolean
}

export interface CategoriesConfigShape {
  blog: CategoryItemShape[]
  experiences: CategoryItemShape[]
}

export interface SeoConfigShape {
  titleSuffix: string
  defaultOgImage: string
  priceRange: string
  openingHours: string
  geo: {
    latitude: number
    longitude: number
  }
  announcementBanner: {
    enabled: boolean
    link: string
    messages: {
      en: string
      fr: string
      ar: string
    }
  }
}

export interface ConfigValidationResult<T = unknown> {
  isValid: boolean
  errors: string[]
  normalized?: T
}

const DISPLAY_CURRENCIES = new Set(['MAD', 'EUR', 'USD'])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9\s-]{8,20}$/
const CATEGORY_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

function isSafeHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 1000) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPositiveFiniteNumber(value: unknown, max = 1000): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max
}

function isSafeLinkOrEmpty(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (trimmed === '') return true
  if (trimmed.startsWith('/')) return !trimmed.includes('..') && !trimmed.includes('\0')
  return isSafeHttpUrl(trimmed)
}

export function validateCurrencyConfig(payload: unknown): ConfigValidationResult<CurrencyConfigShape> {
  const errors: string[] = []
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { isValid: false, errors: ['currencyConfig must be a JSON object.'] }
  }
  const obj = payload as Record<string, unknown>

  const baseCurrency = asTrimmedString(obj.baseCurrency || 'MAD')
  if (baseCurrency !== 'MAD') {
    errors.push('baseCurrency must remain "MAD".')
  }

  const defaultDisplay = asTrimmedString(obj.defaultDisplay || 'EUR')
  if (!DISPLAY_CURRENCIES.has(defaultDisplay)) {
    errors.push('defaultDisplay must be one of MAD, EUR, or USD.')
  }

  const rates = obj.rates as Record<string, unknown> | undefined
  if (!rates || typeof rates !== 'object') {
    errors.push('rates object is required.')
  } else {
    if (rates.MAD !== 1) errors.push('rates.MAD must equal 1.')
    if (!isPositiveFiniteNumber(rates.EUR, 10)) errors.push('rates.EUR must be between 0 and 10.')
    if (!isPositiveFiniteNumber(rates.USD, 10)) errors.push('rates.USD must be between 0 and 10.')
  }

  const symbols = obj.symbols as Record<string, unknown> | undefined
  if (!symbols || typeof symbols !== 'object') {
    errors.push('symbols object is required.')
  } else {
    for (const code of ['MAD', 'EUR', 'USD']) {
      const sym = asTrimmedString(symbols[code])
      if (!sym || sym.length > 10) {
        errors.push(`symbols.${code} must be 1-10 characters.`)
      }
    }
  }

  let groupDiscountMad: number | undefined
  if (obj.groupDiscountMad !== undefined && obj.groupDiscountMad !== null && obj.groupDiscountMad !== '') {
    const num = Number(obj.groupDiscountMad)
    if (!Number.isFinite(num) || num < 0 || num > 10000) {
      errors.push('groupDiscountMad must be between 0 and 10000.')
    } else {
      groupDiscountMad = Math.round(num)
    }
  }

  let groupMinSize: number | undefined
  if (obj.groupMinSize !== undefined && obj.groupMinSize !== null && obj.groupMinSize !== '') {
    const num = Number(obj.groupMinSize)
    if (!Number.isInteger(num) || num < 2 || num > 50) {
      errors.push('groupMinSize must be an integer between 2 and 50.')
    } else {
      groupMinSize = num
    }
  }

  if (errors.length > 0) return { isValid: false, errors }

  return {
    isValid: true,
    errors: [],
    normalized: {
      baseCurrency: 'MAD',
      defaultDisplay: defaultDisplay as 'MAD' | 'EUR' | 'USD',
      rates: {
        MAD: 1,
        EUR: Number(rates!.EUR),
        USD: Number(rates!.USD),
      },
      symbols: {
        MAD: asTrimmedString(symbols!.MAD),
        EUR: asTrimmedString(symbols!.EUR),
        USD: asTrimmedString(symbols!.USD),
      },
      ...(groupDiscountMad !== undefined ? { groupDiscountMad } : {}),
      ...(groupMinSize !== undefined ? { groupMinSize } : {}),
    },
  }
}

export function validateSiteConfig(payload: unknown): ConfigValidationResult<SiteConfigShape> {
  const errors: string[] = []
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { isValid: false, errors: ['siteConfig must be a JSON object.'] }
  }
  const obj = payload as Record<string, unknown>

  const whatsapp = obj.whatsapp as Record<string, unknown> | undefined
  const waNum = asTrimmedString(whatsapp?.number)
  if (!PHONE_RE.test(waNum)) {
    errors.push('whatsapp.number must be a valid phone number (+212...).')
  }

  const email = obj.email as Record<string, unknown> | undefined
  const emailPrimary = asTrimmedString(email?.primary)
  const emailAlt = asTrimmedString(email?.alternate || emailPrimary)
  if (!EMAIL_RE.test(emailPrimary)) errors.push('email.primary must be a valid email address.')
  if (!EMAIL_RE.test(emailAlt)) errors.push('email.alternate must be a valid email address.')

  const social = obj.social as Record<string, unknown> | undefined
  const instagram = asTrimmedString(social?.instagram)
  const facebook = asTrimmedString(social?.facebook)
  const youtube = asTrimmedString(social?.youtube)
  const tiktok = asTrimmedString(social?.tiktok)
  const tripadvisor = asTrimmedString(social?.tripadvisor)
  if (!isSafeHttpUrl(instagram)) errors.push('social.instagram must be a valid http(s) URL.')
  if (!isSafeHttpUrl(facebook)) errors.push('social.facebook must be a valid http(s) URL.')
  if (!isSafeHttpUrl(youtube)) errors.push('social.youtube must be a valid http(s) URL.')
  if (tiktok !== '' && !isSafeHttpUrl(tiktok)) {
    errors.push('social.tiktok must be empty or a valid http(s) URL.')
  }
  if (tripadvisor !== '' && !isSafeHttpUrl(tripadvisor)) {
    errors.push('social.tripadvisor must be empty or a valid http(s) URL.')
  }

  const map = obj.map as Record<string, unknown> | undefined
  const mapUrl = asTrimmedString(map?.url)
  const mapEmbedUrl = asTrimmedString(map?.embedUrl)
  if (!isSafeHttpUrl(mapUrl)) errors.push('map.url must be a valid http(s) URL.')
  if (!isSafeHttpUrl(mapEmbedUrl)) errors.push('map.embedUrl must be a valid http(s) URL.')

  const website = asTrimmedString(obj.website)
  if (!isSafeHttpUrl(website)) errors.push('website must be a valid http(s) URL.')

  const brandName = asTrimmedString(obj.brandName)
  const phone = asTrimmedString(obj.phone)
  if (phone !== '' && !PHONE_RE.test(phone)) {
    errors.push('phone must be empty or a valid phone number.')
  }
  const address = asTrimmedString(obj.address)
  const whatsappGreeting = asTrimmedString(obj.whatsappGreeting)

  let pickupAreas: string[] | undefined
  if (obj.pickupAreas !== undefined) {
    if (!Array.isArray(obj.pickupAreas)) {
      errors.push('pickupAreas must be an array of strings.')
    } else {
      pickupAreas = obj.pickupAreas
        .map((item) => asTrimmedString(item))
        .filter((item) => item.length > 0 && item.length <= 80)
        .slice(0, 30)
    }
  }

  if (errors.length > 0) return { isValid: false, errors }

  return {
    isValid: true,
    errors: [],
    normalized: {
      ...(brandName ? { brandName: brandName.slice(0, 120) } : {}),
      ...(phone ? { phone } : {}),
      ...(address ? { address: address.slice(0, 240) } : {}),
      ...(whatsappGreeting ? { whatsappGreeting: whatsappGreeting.slice(0, 280) } : {}),
      ...(pickupAreas !== undefined ? { pickupAreas } : {}),
      whatsapp: { number: waNum },
      email: { primary: emailPrimary, alternate: emailAlt },
      social: {
        instagram,
        facebook,
        youtube,
        ...(tiktok ? { tiktok } : {}),
        ...(tripadvisor ? { tripadvisor } : {}),
      },
      map: { url: mapUrl, embedUrl: mapEmbedUrl },
      website,
    },
  }
}

export function validateCategoriesConfig(
  payload: unknown
): ConfigValidationResult<CategoriesConfigShape> {
  const errors: string[] = []
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { isValid: false, errors: ['categoriesConfig must be a JSON object.'] }
  }
  const obj = payload as Record<string, unknown>

  const normalizeList = (
    rawList: unknown,
    sectionName: 'blog' | 'experiences'
  ): CategoryItemShape[] => {
    if (!Array.isArray(rawList) || rawList.length === 0) {
      errors.push(`${sectionName} categories must be a non-empty array.`)
      return []
    }
    const seen = new Set<string>()
    const result: CategoryItemShape[] = []
    rawList.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${sectionName}[${idx}] must be an object.`)
        return
      }
      const item = entry as Record<string, unknown>
      const slug = asTrimmedString(item.slug).toLowerCase()
      if (!CATEGORY_SLUG_RE.test(slug) || slug === 'all') {
        errors.push(`${sectionName}[${idx}].slug must be lowercase kebab-case (not "all").`)
        return
      }
      if (seen.has(slug)) {
        errors.push(`${sectionName}[${idx}].slug "${slug}" is duplicated.`)
        return
      }
      seen.add(slug)
      const labels = (item.labels && typeof item.labels === 'object' ? item.labels : {}) as Record<
        string,
        unknown
      >
      const en = asTrimmedString(labels.en)
      const fr = asTrimmedString(labels.fr)
      const ar = asTrimmedString(labels.ar)
      if (!en || !fr || !ar) {
        errors.push(`${sectionName}.${slug} requires EN, FR, and AR labels.`)
        return
      }
      const normalizedItem: CategoryItemShape = {
        slug,
        labels: {
          en: en.slice(0, 60),
          fr: fr.slice(0, 60),
          ar: ar.slice(0, 60),
        },
      }
      if (sectionName === 'experiences') {
        normalizedItem.isMotorized = item.isMotorized === true
      }
      result.push(normalizedItem)
    })
    return result
  }

  const blog = normalizeList(obj.blog, 'blog')
  const experiences = normalizeList(obj.experiences, 'experiences')

  if (errors.length > 0) return { isValid: false, errors }
  return {
    isValid: true,
    errors: [],
    normalized: { blog, experiences },
  }
}

export function validateSeoConfig(payload: unknown): ConfigValidationResult<SeoConfigShape> {
  const errors: string[] = []
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { isValid: false, errors: ['seoConfig must be a JSON object.'] }
  }
  const obj = payload as Record<string, unknown>

  const titleSuffix = asTrimmedString(obj.titleSuffix || '- Agadir Berber Experience')
  const defaultOgImage = asTrimmedString(obj.defaultOgImage)
  if (!defaultOgImage || (!isSafeHttpUrl(defaultOgImage) && !defaultOgImage.startsWith('/images/'))) {
    errors.push('defaultOgImage must be a valid https:// URL or /images/... path.')
  }
  const priceRange = asTrimmedString(obj.priceRange || '250 MAD - 600 MAD')
  const openingHours = asTrimmedString(obj.openingHours || 'Mo-Su 08:00-20:00')

  const geoRaw = (obj.geo && typeof obj.geo === 'object' ? obj.geo : {}) as Record<string, unknown>
  const lat = Number(geoRaw.latitude ?? 30.3878232)
  const lng = Number(geoRaw.longitude ?? -9.5687388)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.push('geo.latitude must be between -90 and 90.')
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    errors.push('geo.longitude must be between -180 and 180.')
  }

  const bannerRaw = (
    obj.announcementBanner && typeof obj.announcementBanner === 'object'
      ? obj.announcementBanner
      : {}
  ) as Record<string, unknown>
  const bannerEnabled = bannerRaw.enabled === true
  const bannerLink = asTrimmedString(bannerRaw.link ?? '/services')
  if (!isSafeLinkOrEmpty(bannerLink)) {
    errors.push('announcementBanner.link must be empty, a relative path (/...), or http(s) URL.')
  }
  const msgsRaw = (
    bannerRaw.messages && typeof bannerRaw.messages === 'object' ? bannerRaw.messages : {}
  ) as Record<string, unknown>
  const msgEn = asTrimmedString(msgsRaw.en)
  const msgFr = asTrimmedString(msgsRaw.fr)
  const msgAr = asTrimmedString(msgsRaw.ar)
  if (bannerEnabled && (!msgEn || !msgFr || !msgAr)) {
    errors.push('announcementBanner requires EN, FR, and AR messages when enabled.')
  }

  if (errors.length > 0) return { isValid: false, errors }
  return {
    isValid: true,
    errors: [],
    normalized: {
      titleSuffix: titleSuffix.slice(0, 80),
      defaultOgImage,
      priceRange: priceRange.slice(0, 60),
      openingHours: openingHours.slice(0, 60),
      geo: { latitude: lat, longitude: lng },
      announcementBanner: {
        enabled: bannerEnabled,
        link: bannerLink,
        messages: {
          en: msgEn.slice(0, 220),
          fr: msgFr.slice(0, 220),
          ar: msgAr.slice(0, 220),
        },
      },
    },
  }
}

export function validateDataConfigPayload(
  key: AdminDataConfigKey,
  payload: unknown
): ConfigValidationResult {
  if (key === 'currencyConfig') return validateCurrencyConfig(payload)
  if (key === 'siteConfig') return validateSiteConfig(payload)
  if (key === 'categoriesConfig') return validateCategoriesConfig(payload)
  if (key === 'seoConfig') return validateSeoConfig(payload)
  return { isValid: false, errors: [`Unknown config key: ${String(key)}`] }
}

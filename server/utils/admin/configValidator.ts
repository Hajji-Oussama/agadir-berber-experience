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
}

export interface SiteConfigShape {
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
  }
  map: {
    url: string
    embedUrl: string
  }
  website: string
}

export interface ConfigValidationResult<T = unknown> {
  isValid: boolean
  errors: string[]
  normalized?: T
}

const DISPLAY_CURRENCIES = new Set(['MAD', 'EUR', 'USD'])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9\s-]{8,20}$/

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
  if (!isSafeHttpUrl(instagram)) errors.push('social.instagram must be a valid http(s) URL.')
  if (!isSafeHttpUrl(facebook)) errors.push('social.facebook must be a valid http(s) URL.')
  if (!isSafeHttpUrl(youtube)) errors.push('social.youtube must be a valid http(s) URL.')

  const map = obj.map as Record<string, unknown> | undefined
  const mapUrl = asTrimmedString(map?.url)
  const mapEmbedUrl = asTrimmedString(map?.embedUrl)
  if (!isSafeHttpUrl(mapUrl)) errors.push('map.url must be a valid http(s) URL.')
  if (!isSafeHttpUrl(mapEmbedUrl)) errors.push('map.embedUrl must be a valid http(s) URL.')

  const website = asTrimmedString(obj.website)
  if (!isSafeHttpUrl(website)) errors.push('website must be a valid http(s) URL.')

  if (errors.length > 0) return { isValid: false, errors }

  return {
    isValid: true,
    errors: [],
    normalized: {
      whatsapp: { number: waNum },
      email: { primary: emailPrimary, alternate: emailAlt },
      social: { instagram, facebook, youtube },
      map: { url: mapUrl, embedUrl: mapEmbedUrl },
      website,
    },
  }
}

export function validateDataConfigPayload(
  key: AdminDataConfigKey,
  payload: unknown
): ConfigValidationResult {
  if (key === 'currencyConfig') return validateCurrencyConfig(payload)
  if (key === 'siteConfig') return validateSiteConfig(payload)
  return { isValid: false, errors: [`Unknown config key: ${String(key)}`] }
}

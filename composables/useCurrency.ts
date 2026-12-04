import currencyConfig from '~/data/currencyConfig.json'

export type CurrencyCode = keyof typeof currencyConfig.rates

const activeCurrency = ref<CurrencyCode>(currencyConfig.defaultDisplay as CurrencyCode)

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
}

function normalizeDigits(raw: string): string {
  return raw.replace(/[٠-٩]/g, (d) => ARABIC_INDIC_DIGITS[d] ?? d)
}

/**
 * Parse a numeric value or MAD-denominated price string (e.g. `350`, `"350"`,
 * `"350 MAD"`, `"400 درهم"`, `"350 DH"`). Returns `null` for non-numeric or
 * non-MAD values so callers never produce `NaN`.
 */
export function parseMadPrice(amount: string | number | null | undefined): number | null {
  if (amount == null || amount === '') return null
  if (typeof amount === 'number') {
    return Number.isFinite(amount) ? amount : null
  }
  const normalized = normalizeDigits(String(amount)).trim()
  const match = normalized.match(/^(\d+(?:\.\d+)?)\s*(?:MAD|DH|Dhs|درهم(?:اً|ا)?|دراهم|د\.م\.?)?$/i)
  if (!match) return null
  const num = Number(match[1])
  return Number.isFinite(num) ? num : null
}

/** Convert a MAD amount into the target currency using `data/currencyConfig.json`. */
export function convertFromMad(
  madAmount: number,
  targetCurrency: CurrencyCode = activeCurrency.value,
): number {
  const rate = currencyConfig.rates[targetCurrency] ?? 1
  return Math.round(madAmount * rate * 100) / 100
}

/** Format a converted numeric amount with the currency symbol from `currencyConfig.json`. */
export function formatCurrencyAmount(
  convertedAmount: number,
  targetCurrency: CurrencyCode = activeCurrency.value,
): string {
  const symbol = currencyConfig.symbols[targetCurrency] ?? targetCurrency
  const formatted = Number.isInteger(convertedAmount)
    ? String(convertedAmount)
    : convertedAmount.toFixed(2).replace(/\.00$/, '')
  if (symbol.length > 1) {
    return `${formatted} ${symbol}`
  }
  return `${symbol}${formatted}`
}

function formatPrice(
  amount: string | number | null | undefined,
  targetCurrency: CurrencyCode = activeCurrency.value,
): string {
  const mad = parseMadPrice(amount)
  if (mad === null) {
    return typeof amount === 'string' ? amount.trim() : ''
  }
  const converted = convertFromMad(mad, targetCurrency)
  return formatCurrencyAmount(converted, targetCurrency)
}

// Matches single MAD prices and multilingual price ranges across EN/FR/AR:
// - Numbers with optional thousands separators (1,000 / 1 000) or decimals
// - Optional range connector (-, –, —, to, or, and, à, ou, et, إلى, الى, أو, او, حتى)
// - Mandatory MAD currency token (MAD, DH, Dhs, درهم, درهماً, درهما, دراهم, د.م., د.م)
// - Optional redundant parenthetical approximation (~€56), (~56 €), (~24 يورو), (roughly €35–40)
const NUM_TOKEN = '(?:[0-9٠-٩]{1,3}(?:[,\\u00A0 ][0-9٠-٩]{3})+|[0-9٠-٩]+(?:[.,][0-9٠-٩]+)?)'
const RANGE_CONNECTOR = '(?:\\s*[-–—]\\s*|\\s+(?:to|or|and|à|ou|et|إلى|الى|أو|او|حتى)\\s+)'
const MAD_UNIT = '(?:MAD|DHs?|درهم(?:اً|ا)?|دراهم|د\\.م\\.?)'
const PAREN_APPROX =
  '(?:\\s*\\(\\s*(?:(?:~|≈|roughly|approx\\.?|environ|حوالي)\\s*)?(?:(?:€|\\$|EUR|USD)\\s*[0-9٠-٩][0-9٠-٩.,\\s–-]*|[0-9٠-٩][0-9٠-٩.,\\s–-]*\\s*(?:€|\\$|EUR|USD|يورو|دولار))(?:\\s*\\/\\s*(?:€|\\$|EUR|USD)?\\s*[0-9٠-٩][0-9٠-٩.,\\s–-]*\\s*(?:€|\\$|EUR|USD|يورو|دولار)?)?\\s*\\))?'

const INLINE_MAD_PATTERN = new RegExp(
  `(${NUM_TOKEN})(?:(${RANGE_CONNECTOR})(${NUM_TOKEN}))?(\\+?)\\s*${MAD_UNIT}(?=$|[\\s.,;:!?،؛؟"'«»()[\\]/—–-])${PAREN_APPROX}`,
  'gi',
)

function parseTokenNumber(raw: string): number | null {
  const cleaned = normalizeDigits(raw).replace(/[,\s\u00A0]/g, '')
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : null
}

/**
 * Replace inline MAD price tokens and multilingual ranges (e.g. `600 MAD`,
 * `600 إلى 700 درهم`, `200 إلى 250 درهماً`, `400 أو 500 درهم`, `150-250 MAD`,
 * `400 to 500 MAD`, `600 MAD (~€56)`) inside prose/table strings with the active
 * currency while preserving surrounding text and ignoring non-price numbers.
 */
export function formatInlineMadPrices(
  text: string,
  targetCurrency: CurrencyCode = activeCurrency.value,
): string {
  if (!text || typeof text !== 'string') return text ?? ''
  if (targetCurrency === 'MAD') return text

  return text.replace(
    INLINE_MAD_PATTERN,
    (
      fullMatch,
      firstRaw: string,
      connector: string | undefined,
      secondRaw: string | undefined,
      plusSign: string,
    ) => {
      const firstMad = parseTokenNumber(firstRaw)
      if (firstMad === null) return fullMatch
      const firstConverted = convertFromMad(firstMad, targetCurrency)
      const firstFormatted = formatCurrencyAmount(firstConverted, targetCurrency)

      if (secondRaw && connector) {
        const secondMad = parseTokenNumber(secondRaw)
        if (secondMad === null) return fullMatch
        const secondConverted = convertFromMad(secondMad, targetCurrency)
        const secondFormatted = formatCurrencyAmount(secondConverted, targetCurrency)
        return `${firstFormatted}${connector}${secondFormatted}${plusSign}`
      }

      return `${firstFormatted}${plusSign}`
    },
  )
}

export function useCurrency() {
  return {
    activeCurrency,
    parseMadPrice,
    convertFromMad,
    formatCurrencyAmount,
    formatPrice,
    formatInlineMadPrices: (text: string, currency: CurrencyCode = activeCurrency.value) =>
      formatInlineMadPrices(text, currency),
    rates: currencyConfig.rates,
    symbols: currencyConfig.symbols,
  }
}

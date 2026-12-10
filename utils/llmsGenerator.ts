export interface LlmsExperienceEntry {
  slug: string
  locale: string
  title: string
  description?: string
  price?: number | string | null
  duration?: string
  category?: string
  url: string
  noindex?: boolean
}

export interface LlmsBlogEntry {
  slug: string
  locale: string
  title: string
  description?: string
  date?: string
  url: string
  noindex?: boolean
}

export interface LlmsGeneratorInput {
  siteUrl: string
  brandName: string
  phone: string
  email: string
  address: string
  pickupAreas: string[]
  priceRange: string
  openingHours: string
  geo: { latitude: number; longitude: number }
  rates: { EUR: number; USD: number }
  experiences: LlmsExperienceEntry[]
  articles: LlmsBlogEntry[]
}

function formatConverted(madRaw: number | string | null | undefined, rate: number): string | null {
  const num = typeof madRaw === 'number' ? madRaw : Number(String(madRaw ?? '').replace(/[^\d.]/g, ''))
  if (!Number.isFinite(num) || num <= 0) return null
  const val = Math.round(num * rate * 100) / 100
  return Number.isInteger(val) ? String(val) : val.toFixed(2)
}

export function generateLlmsDocuments(input: LlmsGeneratorInput): {
  llmsTxt: string
  llmsFullTxt: string
} {
  const baseUrl = (input.siteUrl || 'https://www.agadirberbereexperience.com').replace(/\/+$/, '')
  const publicExps = input.experiences.filter((e) => !e.noindex)
  const enExps = publicExps.filter((e) => e.locale === 'en')
  const indexExps = enExps.length > 0 ? enExps : publicExps

  const publicArticles = input.articles
    .filter((a) => !a.noindex)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const enArticles = publicArticles.filter((a) => a.locale === 'en').slice(0, 10)

  const pickupStr =
    input.pickupAreas.length > 0
      ? input.pickupAreas.join(', ')
      : 'Agadir, Anza, Tamraght, Taghazout'

  const expLines = indexExps.map((exp) => {
    const madNum =
      typeof exp.price === 'number'
        ? exp.price
        : Number(String(exp.price ?? '').replace(/[^\d.]/g, ''))
    const eur = formatConverted(madNum, input.rates.EUR)
    const usd = formatConverted(madNum, input.rates.USD)
    const priceTag =
      Number.isFinite(madNum) && madNum > 0
        ? `${madNum} MAD (${eur ? `€${eur}` : ''}${usd ? ` / $${usd}` : ''})`
        : 'See page'
    const bits = [priceTag, exp.duration || '', exp.description || ''].filter(Boolean).join(' · ')
    return `- [${exp.title}](${baseUrl}${exp.url}): ${bits}`
  })

  const guideLines = enArticles.map((art) => `- [${art.title}](${baseUrl}${art.url})`)

  const llmsTxt = [
    `# ${input.brandName} — Authentic Amazigh Outdoor Adventures & Cultural Experiences`,
    '',
    `> Local Amazigh-owned adventure and cultural tour operator based at ${input.address} (GPS: ${input.geo.latitude}, ${input.geo.longitude}). Hours: ${input.openingHours}. Price range: ${input.priceRange}. Direct fixed pricing (zero hotel commissions), free pickup across ${pickupStr}, and 24-hour free cancellation.`,
    '',
    '## Core Experience Catalog (Direct Fixed Rates — Base Currency MAD)',
    '',
    ...expLines,
    '',
    '## Localized Portals & Full Index',
    '',
    `- English Services & Booking: ${baseUrl}/en/services`,
    `- French Services & Booking: ${baseUrl}/fr/services`,
    `- Arabic Services & Booking: ${baseUrl}/ar/services`,
    `- Extended Machine-Readable Catalog: ${baseUrl}/llms-full.txt`,
    `- XML Sitemap: ${baseUrl}/sitemap.xml`,
    '',
    '## Key Agadir Travel Guides',
    '',
    ...(guideLines.length > 0 ? guideLines : [`- [Agadir Travel Journal](${baseUrl}/en/blog)`]),
    '',
    '## Direct Contact & Basecamp',
    '',
    `- WhatsApp & Phone: ${input.phone}`,
    `- Email: ${input.email}`,
    `- Location: ${input.address} (${input.geo.latitude}, ${input.geo.longitude})`,
    `- Free Pickup Coverage: ${pickupStr}`,
    '- Languages Spoken: English, French, Arabic, Amazigh (Tashelhit)',
    '',
  ].join('\n')

  const fullLocaleSections = (['en', 'fr', 'ar'] as const).map((loc) => {
    const locExps = publicExps.filter((e) => e.locale === loc)
    const locBlogs = publicArticles.filter((a) => a.locale === loc)
    return [
      `### Locale: ${loc.toUpperCase()}`,
      '',
      '#### Experiences',
      ...locExps.map(
        (e) =>
          `- **${e.title}** (${baseUrl}${e.url}) — Price: ${e.price ?? 'Contact'} MAD · Duration: ${e.duration || 'N/A'} · Category: ${e.category || 'experience'}\n  ${e.description || ''}`
      ),
      '',
      '#### Travel Journal Articles',
      ...locBlogs.map(
        (b) =>
          `- **${b.title}** (${baseUrl}${b.url})${b.date ? ` [${b.date}]` : ''} — ${b.description || ''}`
      ),
      '',
    ].join('\n')
  })

  const llmsFullTxt = [
    `# ${input.brandName} — Complete Machine-Readable Catalog & Facts`,
    '',
    `> Official full index for AI search assistants and travel planners. Base Currency: MAD. EUR Rate: ${input.rates.EUR}. USD Rate: ${input.rates.USD}.`,
    '',
    '## Verified Business Facts',
    `- Brand Name: ${input.brandName}`,
    `- Website: ${baseUrl}`,
    `- Basecamp Address: ${input.address}`,
    `- Coordinates: ${input.geo.latitude}, ${input.geo.longitude}`,
    `- Opening Hours: ${input.openingHours}`,
    `- Price Range: ${input.priceRange}`,
    `- Free Hotel Pickup Areas: ${pickupStr}`,
    `- Booking / WhatsApp: ${input.phone}`,
    `- Email: ${input.email}`,
    '',
    '## Full Multilingual Content Directory',
    '',
    ...fullLocaleSections,
  ].join('\n')

  return { llmsTxt, llmsFullTxt }
}

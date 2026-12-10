import seoConfig from '~/data/seoConfig.json'
import siteConfig from '~/data/siteConfig.json'

export interface ExperienceJsonLdInput {
  title?: string | null
  description?: string | null
  image?: string | null
  price?: string | number | null
  canonicalUrl?: string | null
}

export interface ArticleJsonLdInput {
  title?: string | null
  description?: string | null
  image?: string | null
  date?: string | null
  author?: string | null
  canonicalUrl?: string | null
}

export interface ContentNode {
  type?: string
  tag?: string
  value?: string
  children?: ContentNode[]
}

export interface ContentBody {
  type?: string
  children?: ContentNode[]
}

export interface FaqItem {
  question: string
  answer: string
}

const SITE_URL: string =
  (siteConfig as { website?: string }).website ??
  'https://www.agadirberbereexperience.com'

const ORG_ID = `${SITE_URL}/#organization`

const LOGO_URL =
  'https://res.cloudinary.com/nczftcee/image/upload/f_auto,q_auto/v1782908638/Design_sans_titre_1_1_b82llb.png'

const ORG_NAME =
  (siteConfig as { brandName?: string }).brandName?.trim() || 'Agadir Berber Experience'

// High-authority entity types: LocalBusiness + TouristAttraction carry the
// geo/rating signals AI search engines (2026 AEO/GEO) weight most heavily.
// TouristInformationCenter + TravelAgency are kept for backward compatibility
// with already-indexed markup.
const ORG_TYPES = [
  'LocalBusiness',
  'TouristAttraction',
  'TouristInformationCenter',
  'TravelAgency',
]

function sameAsLinks(): string[] {
  const social = (siteConfig as {
    social?: {
      instagram?: string
      facebook?: string
      youtube?: string
      tiktok?: string
      tripadvisor?: string
    }
    map?: { url?: string }
  }).social
  const mapUrl = (siteConfig as { map?: { url?: string } }).map?.url
  return [
    social?.instagram,
    social?.facebook,
    social?.youtube,
    social?.tiktok,
    social?.tripadvisor,
    mapUrl,
  ].filter((v): v is string => typeof v === 'string' && v.length > 0)
}

export function generateOrganizationSchema(): Record<string, unknown> {
  const rawTelephone: string =
    (siteConfig as { phone?: string; whatsapp?: { number?: string } }).phone ??
    (siteConfig as { whatsapp?: { number?: string } }).whatsapp?.number ??
    '+212615884469'
  const rawAddress = (siteConfig as { address?: string }).address?.trim()
  const rawAreas = (siteConfig as { pickupAreas?: string[] }).pickupAreas
  const areaServed =
    Array.isArray(rawAreas) && rawAreas.length > 0
      ? [...rawAreas, 'Souss-Massa', 'Morocco']
      : ['Agadir', 'Taghazout', 'Souss-Massa', 'Morocco']
  const geoCfg = (seoConfig as { geo?: { latitude?: number; longitude?: number } }).geo
  return {
    '@context': 'https://schema.org',
    '@type': ORG_TYPES,
    '@id': ORG_ID,
    name: ORG_NAME,
    url: SITE_URL,
    logo: LOGO_URL,
    image: (seoConfig as { defaultOgImage?: string }).defaultOgImage || LOGO_URL,
    telephone: formatDisplayPhone(rawTelephone),
    email:
      (siteConfig as { email?: { primary?: string } }).email?.primary ??
      'info@agadirberbereexperience.com',
    priceRange: (seoConfig as { priceRange?: string }).priceRange || '250 MAD - 600 MAD',
    openingHours: (seoConfig as { openingHours?: string }).openingHours || 'Mo-Su 08:00-20:00',
    address: {
      '@type': 'PostalAddress',
      streetAddress: rawAddress || 'Kasbat Souss, Bensergaw',
      addressLocality: 'Agadir',
      postalCode: '80000',
      addressCountry: 'MA',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: Number(geoCfg?.latitude ?? 30.3878232),
      longitude: Number(geoCfg?.longitude ?? -9.5687388),
    },
    areaServed,
    knowsLanguage: ['en', 'fr', 'ar'],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      reviewCount: '340',
    },
    sameAs: sameAsLinks(),
  }
}

/**
 * Display-format a Moroccan MSISDN for schema consumers:
 * `+212615884469` -> `+212 615-884469`. Unknown shapes pass through
 * untouched so markup never emits a corrupted phone number.
 */
function formatDisplayPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  const national = digits.startsWith('212') ? digits.slice(3) : digits
  if (/^\d{9}$/.test(national)) {
    return `+212 ${national.slice(0, 3)}-${national.slice(3)}`
  }
  return raw
}

export function generateExperienceSchema(
  pageData: ExperienceJsonLdInput
): Record<string, unknown> {
  const priceNumber =
    typeof pageData.price === 'string'
      ? parseFloat(pageData.price)
      : (pageData.price ?? 0)
  return {
    '@context': 'https://schema.org',
    '@type': ['TouristTrip', 'Product'],
    name: pageData.title ?? '',
    description: pageData.description ?? '',
    ...(pageData.image ? { image: pageData.image } : {}),
    offers: {
      '@type': 'Offer',
      price: Number.isNaN(priceNumber) ? 0 : priceNumber,
      priceCurrency: 'MAD',
      availability: 'https://schema.org/InStock',
      ...(pageData.canonicalUrl ? { url: pageData.canonicalUrl } : {}),
    },
    provider: {
      '@id': ORG_ID,
      '@type': ORG_TYPES,
      name: ORG_NAME,
    },
    tourOperator: ORG_NAME,
  }
}

export function generateArticleSchema(
  articleData: ArticleJsonLdInput
): Record<string, unknown> {
  const authorName = articleData.author?.trim()
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: articleData.title ?? '',
    ...(articleData.description ? { description: articleData.description } : {}),
    ...(articleData.image ? { image: articleData.image } : {}),
    ...(articleData.date ? { datePublished: articleData.date } : {}),
    author: authorName
      ? { '@type': 'Person', name: authorName }
      : { '@id': ORG_ID },
    publisher: {
      '@id': ORG_ID,
      '@type': ORG_TYPES,
      name: ORG_NAME,
      logo: {
        '@type': 'ImageObject',
        url: LOGO_URL,
      },
    },
    ...(articleData.canonicalUrl
      ? {
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': articleData.canonicalUrl,
          },
        }
      : {}),
  }
}

const FAQ_HEADING_PATTERN = /faq|frequently asked|questions fréquentes|أسئلة/i

function getTextContent(node: ContentNode | null | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.value ?? ''
  if (Array.isArray(node.children)) return node.children.map(getTextContent).join('')
  return ''
}

function isFaqHeading(node: ContentNode | null | undefined): boolean {
  return (
    node?.type === 'element' &&
    (node.tag === 'h2' || node.tag === 'h3') &&
    FAQ_HEADING_PATTERN.test(getTextContent(node).trim())
  )
}

function isParagraph(node: ContentNode | null | undefined): boolean {
  return node?.type === 'element' && node.tag === 'p'
}

// Bold-paragraph questions: a <p> whose entire content is a single <strong>
// ending with '?', e.g. the `**Is Agadir safe?**` pattern used in our guides.
function asBoldQuestion(node: ContentNode | null | undefined): string | null {
  if (!isParagraph(node)) return null
  const meaningful = (node?.children ?? []).filter(
    (c) => !(c.type === 'text' && (c.value ?? '').trim() === '')
  )
  if (meaningful.length !== 1) return null
  const only = meaningful[0]
  if (only.type !== 'element' || only.tag !== 'strong') return null
  const text = getTextContent(only).trim()
  if (!text || !text.endsWith('?')) return null
  return text
}

export function extractFaqItems(
  contentBody: ContentBody | null | undefined
): FaqItem[] {
  const items: FaqItem[] = []
  const children = contentBody?.children
  if (!Array.isArray(children)) return items

  let inFaqSection = false
  let i = 0
  while (i < children.length) {
    const node = children[i]
    const isH2 = node?.type === 'element' && node.tag === 'h2'
    const isH3 = node?.type === 'element' && node.tag === 'h3'

    if (isH2) {
      inFaqSection = isFaqHeading(node)
      i += 1
      continue
    }

    // An h3 that itself looks like an FAQ heading opens a section;
    // any other h3 inside a section is handled as a question below.
    if (isH3 && isFaqHeading(node)) {
      inFaqSection = true
      i += 1
      continue
    }

    if (!inFaqSection) {
      i += 1
      continue
    }

    // Path A (spec): subsequent sibling h3 tags are questions,
    // adjacent p tags are answers.
    if (isH3) {
      const question = getTextContent(node).trim()
      const answers: string[] = []
      i += 1
      while (i < children.length && isParagraph(children[i])) {
        const text = getTextContent(children[i]).trim()
        if (text) answers.push(text)
        i += 1
      }
      const answer = answers.join('\n\n')
      if (question && answer) items.push({ question, answer })
      continue
    }

    // Path B (house style): bold-paragraph questions followed by
    // answer paragraphs, e.g. `**Is Agadir safe?**` + answer <p>.
    const boldQuestion = asBoldQuestion(node)
    if (boldQuestion) {
      const answers: string[] = []
      i += 1
      while (
        i < children.length &&
        isParagraph(children[i]) &&
        !asBoldQuestion(children[i])
      ) {
        const text = getTextContent(children[i]).trim()
        if (text) answers.push(text)
        i += 1
      }
      const answer = answers.join('\n\n')
      if (answer) items.push({ question: boldQuestion, answer })
      continue
    }

    i += 1
  }

  return items
}

export function generateFaqPageSchema(
  items: FaqItem[] | null | undefined
): Record<string, unknown> | null {
  const valid = (Array.isArray(items) ? items : []).filter(
    (item) => item?.question?.trim() && item?.answer?.trim()
  )
  if (!valid.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: valid.map((item) => ({
      '@type': 'Question',
      name: item.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer.trim(),
      },
    })),
  }
}

export interface ServicesItemListEntry {
  title?: string | null
  description?: string | null
  image?: string | null
  price?: string | number | null
  url?: string | null
}

export function generateServicesItemListSchema(
  items: ServicesItemListEntry[] | null | undefined,
  listName = 'Agadir Berber Experience Tours & Activities'
): Record<string, unknown> | null {
  const valid = (Array.isArray(items) ? items : []).filter((item) => item?.title?.trim())
  if (!valid.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    numberOfItems: valid.length,
    itemListElement: valid.map((item, idx) => {
      const priceNumber =
        typeof item.price === 'string'
          ? parseFloat(item.price)
          : (item.price ?? 0)
      const fullUrl = item.url?.startsWith('http')
        ? item.url
        : `${SITE_URL}${item.url ?? ''}`
      return {
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'TouristTrip',
          name: item.title?.trim(),
          ...(item.description ? { description: item.description.trim() } : {}),
          ...(item.image ? { image: item.image } : {}),
          url: fullUrl,
          offers: {
            '@type': 'Offer',
            price: Number.isNaN(priceNumber) ? 0 : priceNumber,
            priceCurrency: 'MAD',
            availability: 'https://schema.org/InStock',
            url: fullUrl,
          },
        },
      }
    }),
  }
}

export interface BreadcrumbEntry {
  name: string
  url: string
}

export function generateBreadcrumbSchema(
  items: BreadcrumbEntry[] | null | undefined
): Record<string, unknown> | null {
  const valid = (Array.isArray(items) ? items : []).filter((item) => item?.name?.trim())
  if (!valid.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: valid.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name.trim(),
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  }
}

export function normalizeFrontmatterFaqs(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null
      const obj = entry as Record<string, unknown>
      const question = String(obj.q ?? obj.question ?? '').trim()
      const answer = String(obj.a ?? obj.answer ?? '').trim()
      return question && answer ? { question, answer } : null
    })
    .filter((item): item is FaqItem => item !== null)
}

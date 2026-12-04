import defaultCurrencyConfig from '../../../data/currencyConfig.json'
import { requireAdminSession } from '../../utils/admin/auth'
import { mapWithConcurrency, sendAdminError } from '../../utils/admin/endpointHelpers'
import { parseArticleFile } from '../../utils/admin/fileOps'
import {
  ALLOWED_LOCALES,
  EXPERIENCE_SLUGS,
  repoRelativeContentPath,
  type AdminLocale,
} from '../../utils/admin/pathGuard'
import { getAdminStorage } from '../../utils/admin/storage'

export interface ExperienceLocaleEntry {
  exists: boolean
  title: string
  description: string
  image: string
  price: number | null
  duration: string
  category: string
  vehicle: string
  seats: string
  sha?: string
}

export interface ExperienceCatalogItem {
  slug: string
  type: 'experience'
  title: string
  image: string
  price: number | null
  priceEur: number | null
  duration: string
  category: string
  vehicle: string
  seats: string
  availability: AdminLocale[]
  locales: Record<AdminLocale, ExperienceLocaleEntry>
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asPrice(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function emptyLocaleEntry(): ExperienceLocaleEntry {
  return {
    exists: false,
    title: '',
    description: '',
    image: '',
    price: null,
    duration: '',
    category: '',
    vehicle: '',
    seats: '',
  }
}

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const storage = getAdminStorage(event)

    let eurRate = Number(defaultCurrencyConfig?.rates?.EUR) || 0.1
    try {
      const cfgFile = await storage.readFile('data/currencyConfig.json')
      if (cfgFile?.content) {
        const parsedCfg = JSON.parse(cfgFile.content) as { rates?: { EUR?: unknown } }
        const remoteRate = Number(parsedCfg?.rates?.EUR)
        if (Number.isFinite(remoteRate) && remoteRate > 0) eurRate = remoteRate
      }
    } catch {
      // Keep bundled default currency rate if storage read fails.
    }

    const targets: { slug: string; locale: AdminLocale }[] = []
    for (const slug of EXPERIENCE_SLUGS) {
      for (const locale of ALLOWED_LOCALES) {
        targets.push({ slug, locale })
      }
    }

    const fetched = await mapWithConcurrency(targets, 6, async ({ slug, locale }) => {
      try {
        const file = await storage.readFile(repoRelativeContentPath(locale, slug, 'experience'))
        if (!file) return { slug, locale, entry: emptyLocaleEntry() }
        const { metadata } = parseArticleFile(file.content)
        return {
          slug,
          locale,
          entry: {
            exists: true,
            title: asString(metadata.title),
            description: asString(metadata.description),
            image: asString(metadata.image),
            price: asPrice(metadata.price),
            duration: asString(metadata.duration),
            category: asString(metadata.category),
            vehicle: asString(metadata.vehicle),
            seats: asString(metadata.seats),
            sha: file.sha,
          } satisfies ExperienceLocaleEntry,
        }
      } catch {
        return { slug, locale, entry: emptyLocaleEntry() }
      }
    })

    const bySlug = new Map<string, Record<AdminLocale, ExperienceLocaleEntry>>()
    for (const slug of EXPERIENCE_SLUGS) {
      bySlug.set(slug, {
        en: emptyLocaleEntry(),
        fr: emptyLocaleEntry(),
        ar: emptyLocaleEntry(),
      })
    }
    for (const row of fetched) {
      const map = bySlug.get(row.slug)
      if (map) map[row.locale] = row.entry
    }

    const items: ExperienceCatalogItem[] = EXPERIENCE_SLUGS.map((slug) => {
      const locales = bySlug.get(slug)!
      const availability = ALLOWED_LOCALES.filter((l) => locales[l].exists)
      const primary =
        (locales.en.exists && locales.en) ||
        (locales.fr.exists && locales.fr) ||
        locales.ar
      const price = primary.price
      const priceEur = price != null ? Math.round(price * eurRate) : null

      return {
        slug,
        type: 'experience',
        title: primary.title || slug,
        image: primary.image,
        price,
        priceEur,
        duration: primary.duration,
        category: primary.category,
        vehicle: primary.vehicle,
        seats: primary.seats,
        availability,
        locales,
      }
    })

    return {
      success: true,
      data: { items, total: items.length, mode: storage.mode },
    }
  } catch (err) {
    return sendAdminError(event, err, 'experiences.get')
  }
})

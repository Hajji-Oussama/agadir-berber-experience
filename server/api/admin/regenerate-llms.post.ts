import defaultCurrencyConfig from '../../../data/currencyConfig.json'
import defaultSeoConfig from '../../../data/seoConfig.json'
import defaultSiteConfig from '../../../data/siteConfig.json'
import {
  generateLlmsDocuments,
  type LlmsBlogEntry,
  type LlmsExperienceEntry,
} from '../../../utils/llmsGenerator'
import { requireAdminSession } from '../../utils/admin/auth'
import { mapWithConcurrency, sendAdminError } from '../../utils/admin/endpointHelpers'
import { parseArticleFile } from '../../utils/admin/fileOps'
import {
  ALLOWED_LOCALES,
  assertSafeRepoPath,
  type AdminLocale,
} from '../../utils/admin/pathGuard'
import { getAdminStorage } from '../../utils/admin/storage'

export default defineEventHandler(async (event) => {
  try {
    requireAdminSession(event)

    const storage = getAdminStorage(event)

    const [siteFile, currencyFile, seoFile, existingLlms, existingLlmsFull] = await Promise.all([
      storage.readFile('data/siteConfig.json'),
      storage.readFile('data/currencyConfig.json'),
      storage.readFile('data/seoConfig.json'),
      storage.readFile('public/llms.txt'),
      storage.readFile('public/llms-full.txt'),
    ])

    const siteCfg = (siteFile?.content ? JSON.parse(siteFile.content) : defaultSiteConfig) as Record<string, unknown>
    const currencyCfg = (currencyFile?.content ? JSON.parse(currencyFile.content) : defaultCurrencyConfig) as Record<string, unknown>
    const seoCfg = (seoFile?.content ? JSON.parse(seoFile.content) : defaultSeoConfig) as Record<string, unknown>

    const expTargets: { locale: AdminLocale; slug: string; path: string }[] = []
    const blogTargets: { locale: AdminLocale; slug: string; path: string }[] = []

    for (const locale of ALLOWED_LOCALES) {
      const [expEntries, blogEntries] = await Promise.all([
        storage.listDir(`content/${locale}/experiences`),
        storage.listDir(`content/${locale}/blog`),
      ])
      for (const e of expEntries) {
        if (!e.name.endsWith('.md')) continue
        expTargets.push({ locale, slug: e.name.replace(/\.md$/, ''), path: e.path })
      }
      for (const b of blogEntries) {
        if (!b.name.endsWith('.md')) continue
        blogTargets.push({ locale, slug: b.name.replace(/\.md$/, ''), path: b.path })
      }
    }

    const experiencesRaw = await mapWithConcurrency(expTargets, 6, async (target) => {
      const file = await storage.readFile(target.path)
      if (!file) return null
      try {
        const parsed = parseArticleFile(file.content)
        const m = parsed.metadata
        return {
          slug: target.slug,
          locale: target.locale,
          title: String(m.title ?? target.slug),
          description: String(m.description ?? ''),
          price: (m.price as number | string | null | undefined) ?? null,
          duration: String(m.duration ?? ''),
          category: String(m.category ?? ''),
          url: `/${target.locale}/experiences/${target.slug}`,
          noindex: m.noindex === true || m.noindex === 'true',
        } satisfies LlmsExperienceEntry
      } catch {
        return null
      }
    })

    const articlesRaw = await mapWithConcurrency(blogTargets, 6, async (target) => {
      const file = await storage.readFile(target.path)
      if (!file) return null
      try {
        const parsed = parseArticleFile(file.content)
        const m = parsed.metadata
        return {
          slug: target.slug,
          locale: target.locale,
          title: String(m.title ?? target.slug),
          description: String(m.description ?? ''),
          date: String(m.date ?? ''),
          url: `/${target.locale}/blog/${target.slug}`,
          noindex: m.noindex === true || m.noindex === 'true',
        } satisfies LlmsBlogEntry
      } catch {
        return null
      }
    })

    const ratesObj = (currencyCfg.rates ?? {}) as Record<string, unknown>
    const waObj = (siteCfg.whatsapp ?? {}) as Record<string, unknown>
    const emailObj = (siteCfg.email ?? {}) as Record<string, unknown>
    const geoObj = (seoCfg.geo ?? {}) as Record<string, unknown>

    const { llmsTxt, llmsFullTxt } = generateLlmsDocuments({
      siteUrl: String(siteCfg.website || 'https://www.agadirberbereexperience.com'),
      brandName: String(siteCfg.brandName || 'Agadir Berbère Expérience'),
      phone: String(siteCfg.phone || waObj.number || '+212 615-884469'),
      email: String(emailObj.primary || 'info@agadirberbereexperience.com'),
      address: String(siteCfg.address || 'Kasbat Souss, Bensergaw, Agadir 80000, Morocco'),
      pickupAreas: Array.isArray(siteCfg.pickupAreas)
        ? siteCfg.pickupAreas.map((p) => String(p))
        : ['Agadir', 'Anza', 'Tamraght', 'Taghazout'],
      priceRange: String(seoCfg.priceRange || '250 MAD - 600 MAD'),
      openingHours: String(seoCfg.openingHours || 'Mo-Su 08:00-20:00'),
      geo: {
        latitude: Number(geoObj.latitude ?? 30.3878232),
        longitude: Number(geoObj.longitude ?? -9.5687388),
      },
      rates: {
        EUR: Number(ratesObj.EUR ?? 0.1),
        USD: Number(ratesObj.USD ?? 0.1),
      },
      experiences: experiencesRaw.filter((x): x is LlmsExperienceEntry => x !== null),
      articles: articlesRaw.filter((x): x is LlmsBlogEntry => x !== null),
    })

    const commit = await storage.publishBatch(
      [
        {
          path: assertSafeRepoPath('public/llms.txt'),
          content: llmsTxt,
          action: 'upsert',
          ...(existingLlms?.sha ? { baseSha: existingLlms.sha } : {}),
        },
        {
          path: assertSafeRepoPath('public/llms-full.txt'),
          content: llmsFullTxt,
          action: 'upsert',
          ...(existingLlmsFull?.sha ? { baseSha: existingLlmsFull.sha } : {}),
        },
      ],
      'chore(seo): regenerate llms.txt & llms-full.txt from live catalog'
    )

    return {
      success: true,
      data: {
        commit,
        llmsBytes: Buffer.byteLength(llmsTxt, 'utf8'),
        llmsFullBytes: Buffer.byteLength(llmsFullTxt, 'utf8'),
      },
    }
  } catch (err) {
    return sendAdminError(event, err, 'regenerate-llms.post')
  }
})

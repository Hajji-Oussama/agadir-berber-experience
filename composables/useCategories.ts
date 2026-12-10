import categoriesConfigJson from '~/data/categoriesConfig.json'

export type CategoryLocale = 'en' | 'fr' | 'ar'

export interface CategoryLabels {
  en: string
  fr: string
  ar: string
}

export interface BlogCategoryEntry {
  slug: string
  labels: CategoryLabels
}

export interface ExperienceCategoryEntry {
  slug: string
  labels: CategoryLabels
  isMotorized?: boolean
}

export interface CategoriesConfigData {
  blog: BlogCategoryEntry[]
  experiences: ExperienceCategoryEntry[]
}

function cloneCategoriesConfig(raw: unknown): CategoriesConfigData {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const blogRaw = Array.isArray(src.blog) ? src.blog : []
  const expRaw = Array.isArray(src.experiences) ? src.experiences : []

  const normalizeEntry = (item: unknown, withMotorized: boolean) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const labelsObj = (obj.labels && typeof obj.labels === 'object' ? obj.labels : {}) as Record<string, unknown>
    const slug = String(obj.slug ?? '').trim()
    const base = {
      slug,
      labels: {
        en: String(labelsObj.en ?? slug).trim(),
        fr: String(labelsObj.fr ?? labelsObj.en ?? slug).trim(),
        ar: String(labelsObj.ar ?? labelsObj.en ?? slug).trim(),
      },
    }
    if (!withMotorized) return base
    return {
      ...base,
      isMotorized: obj.isMotorized === true,
    }
  }

  return {
    blog: blogRaw.map((item) => normalizeEntry(item, false)).filter((x) => x.slug !== ''),
    experiences: expRaw.map((item) => normalizeEntry(item, true)).filter((x) => x.slug !== ''),
  }
}

export function useCategories() {
  const categoriesConfig = useState<CategoriesConfigData>('categories-config', () =>
    cloneCategoriesConfig(categoriesConfigJson)
  )

  function setCategoriesConfig(next: CategoriesConfigData): void {
    categoriesConfig.value = cloneCategoriesConfig(next)
  }

  function resolveLocaleKey(raw?: string): CategoryLocale {
    if (raw === 'fr' || raw === 'ar') return raw
    return 'en'
  }

  function getBlogCategories() {
    return categoriesConfig.value.blog
  }

  function getExperienceCategories() {
    return categoriesConfig.value.experiences
  }

  function getCategoryLabel(
    section: 'blog' | 'experiences',
    slug?: string | null,
    localeRaw?: string
  ): string {
    const target = String(slug ?? '').trim()
    if (!target) return ''
    const loc = resolveLocaleKey(localeRaw)
    const list =
      section === 'experiences'
        ? categoriesConfig.value.experiences
        : categoriesConfig.value.blog
    const hit = list.find((item) => item.slug === target)
    return hit?.labels[loc] || hit?.labels.en || target
  }

  function isCategoryMotorized(slug?: string | null): boolean {
    const target = String(slug ?? '').trim()
    if (!target) return false
    const hit = categoriesConfig.value.experiences.find((item) => item.slug === target)
    return hit?.isMotorized === true
  }

  return {
    categoriesConfig,
    setCategoriesConfig,
    getBlogCategories,
    getExperienceCategories,
    getCategoryLabel,
    isCategoryMotorized,
  }
}

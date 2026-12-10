import { createLogger } from '~/utils/logger'
import { isNetworkError } from '~/composables/useSafeAsync'

const studioLogger = createLogger('useStudio')

export type StudioLocale = 'ar' | 'en' | 'fr'
export type ViewMode = 'split' | 'editor' | 'preview'
export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error'
/** Admin-managed content type: blog articles or experience (tour) pages. */
export type StudioContentType = 'blog' | 'experience'

/** Normalize a raw `type` route/API value; defaults to `blog`. */
export function normalizeStudioContentType(raw: unknown): StudioContentType {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value === 'experience' || value === 'experiences') return 'experience'
  return 'blog'
}

/** Public route segment for a content type. */
export function routeSegmentForType(contentType: StudioContentType): string {
  return contentType === 'experience' ? 'experiences' : 'blog'
}

export interface StudioArticleListItem {
  slug: string
  locale: StudioLocale
  title: string
  date: string
  image: string
}

export interface StudioArticle {
  metadata: Record<string, unknown>
  rawContent: string
}

function hashSnapshot(snapshot: string): string {
  let hash = 5381
  for (let i = 0; i < snapshot.length; i++) {
    hash = ((hash << 5) + hash + snapshot.charCodeAt(i)) >>> 0
  }
  return hash.toString(16)
}

export function useStudio() {
  const router = useRouter()

  const articles = ref<StudioArticleListItem[]>([])
  const currentArticle = ref<StudioArticle | null>(null)
  const activeLocale = ref<StudioLocale>('ar')
  const activeSlug = ref<string>('')
  const activeType = ref<StudioContentType>('blog')
  const viewMode = ref<ViewMode>('split')
  const saveStatus = ref<SaveStatus>('saved')
  const errorMessage = ref<string | null>(null)
  const saveWarnings = ref<string[]>([])
  const initialContentHash = ref<string>('')
  const savedFlash = ref<boolean>(false)
  const syncSharedLocales = ref<boolean>(false)

  let flashTimer: ReturnType<typeof setTimeout> | null = null

  const snapshotOf = (): string =>
    JSON.stringify({
      metadata: currentArticle.value?.metadata ?? null,
      rawContent: currentArticle.value?.rawContent ?? '',
    })

  function checkDirty(): void {
    if (saveStatus.value === 'saving') return
    saveStatus.value =
      hashSnapshot(snapshotOf()) === initialContentHash.value ? 'saved' : 'dirty'
  }

  async function fetchArticles(contentType: StudioContentType = 'blog'): Promise<void> {
    try {
      // Paginated envelope `{ items, total, ... }`, tolerant of a legacy
      // plain-array payload. limit=50 keeps the editor selector complete.
      // Exactly one content type is fetched per call — blog and experience
      // states are never mixed.
      const res = await $fetch<{
        success: boolean
        data: StudioArticleListItem[] | { items?: unknown } | null | undefined
      }>('/api/admin/articles', { query: { limit: 50, type: contentType } })
      const data = res?.data
      if (Array.isArray(data)) {
        articles.value = data
      } else if (data && Array.isArray((data as { items?: unknown }).items)) {
        articles.value = (data as { items: StudioArticleListItem[] }).items
      } else {
        articles.value = []
      }
    } catch (err) {
      studioLogger.error('fetchArticles', 'Failed to fetch articles list', err, { contentType })
      errorMessage.value = isNetworkError(err)
        ? 'Network offline — unable to fetch articles.'
        : err instanceof Error
          ? err.message
          : 'Failed to fetch articles.'
    }
  }

  async function loadArticle(
    locale: StudioLocale,
    slug: string,
    contentType: StudioContentType = 'blog'
  ): Promise<void> {
    try {
      const res = await $fetch<{
        success: boolean
        data: { metadata: Record<string, unknown>; rawContent: string }
      }>('/api/admin/article', { query: { locale, slug, type: contentType } })
      currentArticle.value = {
        metadata: res.data?.metadata ?? {},
        rawContent: res.data?.rawContent ?? '',
      }
      activeLocale.value = locale
      activeSlug.value = slug
      activeType.value = contentType
      syncSharedLocales.value = contentType === 'experience'
      initialContentHash.value = hashSnapshot(snapshotOf())
      saveStatus.value = 'saved'
      errorMessage.value = null
      saveWarnings.value = []
      await router.replace({ query: { locale, slug, ...(contentType === 'experience' ? { type: 'experience' } : {}) } })
    } catch (err: unknown) {
      studioLogger.error('loadArticle', 'Failed to load article', err, { locale, slug, contentType })
      const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
      saveStatus.value = 'error'
      errorMessage.value = isNetworkError(err)
        ? 'Network offline — unable to load article.'
        : wrapped?.data?.error?.message || wrapped?.message || 'Failed to load article.'
    }
  }

  async function saveCurrentArticle(): Promise<void> {
    if (saveStatus.value === 'saving') return
    if (!currentArticle.value || !activeSlug.value) {
      saveStatus.value = 'error'
      errorMessage.value = 'No article loaded.'
      return
    }
    saveStatus.value = 'saving'
    errorMessage.value = null
    saveWarnings.value = []
    try {
      const res = await $fetch<{
        success: boolean
        data?: { warnings?: string[] }
        error?: { message?: string }
      }>('/api/admin/save', {
        method: 'POST',
        body: {
          locale: activeLocale.value,
          slug: activeSlug.value,
          type: activeType.value,
          metadata: currentArticle.value.metadata,
          rawContent: currentArticle.value.rawContent,
          syncSharedLocales: syncSharedLocales.value,
        },
      })
      saveWarnings.value = Array.isArray(res?.data?.warnings) ? res.data.warnings : []
      initialContentHash.value = hashSnapshot(snapshotOf())
      saveStatus.value = 'saved'
      savedFlash.value = true
      if (flashTimer) clearTimeout(flashTimer)
      if (typeof window !== 'undefined') {
        flashTimer = setTimeout(() => {
          savedFlash.value = false
        }, 2500)
      }
      await fetchArticles(activeType.value)
    } catch (err: unknown) {
      studioLogger.error('saveCurrentArticle', 'Failed to save article', err, {
        locale: activeLocale.value,
        slug: activeSlug.value,
      })
      const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
      saveStatus.value = 'error'
      errorMessage.value = isNetworkError(err)
        ? 'Network offline — changes kept locally until reconnected.'
        : wrapped?.data?.error?.message || wrapped?.message || 'Save failed.'
    }
  }

  const DRAFT_SKELETON: Record<
    StudioLocale,
    { intro: string; toc: string; faq: string; bookingTitle: string }
  > = {
    ar: {
      intro: 'مقدمة تجيب عن نية البحث في جملتين أو ثلاث.',
      toc: '## المحاور الرئيسية',
      faq: '## الأسئلة الشائعة',
      bookingTitle: 'Sunset Quad Biking',
    },
    en: {
      intro: 'Intro paragraph answering the search intent in 2-3 sentences.',
      toc: '## Key Sections',
      faq: '## Frequently Asked Questions',
      bookingTitle: 'Sunset Quad Biking',
    },
    fr: {
      intro: "Paragraphe d'introduction répondant à l'intention de recherche en 2-3 phrases.",
      toc: '## Sections Clés',
      faq: '## Questions Fréquentes',
      bookingTitle: 'Sunset Quad Biking',
    },
  }

  async function createNewDraft(
    locale: StudioLocale,
    title: string,
    slug: string,
    contentType: StudioContentType = 'blog',
    seedMetadata?: Record<string, unknown>
  ): Promise<void> {
    const cleanTitle = title.trim()
    const skeleton = DRAFT_SKELETON[locale]
    const segment = routeSegmentForType(contentType)
    const baseMeta: Record<string, unknown> = {
      title: cleanTitle,
      description: '',
      image:
        typeof seedMetadata?.image === 'string' && seedMetadata.image
          ? seedMetadata.image
          : '/images/blog/default.webp',
      author:
        typeof seedMetadata?.author === 'string' && seedMetadata.author
          ? seedMetadata.author
          : 'Agadir Berber Team',
      date:
        typeof seedMetadata?.date === 'string' && seedMetadata.date
          ? seedMetadata.date
          : new Date().toISOString().slice(0, 10),
      sitemap: { loc: `/${locale}/${segment}/${slug}` },
    }
    for (const sharedKey of ['category', 'featured', 'price', 'duration', 'gallery', 'focusKeyword', 'noindex'] as const) {
      if (seedMetadata?.[sharedKey] !== undefined) {
        baseMeta[sharedKey] = Array.isArray(seedMetadata[sharedKey])
          ? [...(seedMetadata[sharedKey] as unknown[])]
          : seedMetadata[sharedKey]
      }
    }
    currentArticle.value = {
      metadata: baseMeta,
      rawContent: [
        ':trust-badges',
        '',
        skeleton.intro,
        '',
        skeleton.toc,
        '',
        `:booking-card{title="${skeleton.bookingTitle}" price="400 MAD" link="/${locale}/experiences/quad-biking"}`,
        '',
        skeleton.faq,
        '',
        `:share-buttons`,
      ].join('\n'),
    }
    activeLocale.value = locale
    activeSlug.value = slug
    activeType.value = contentType
    syncSharedLocales.value = contentType === 'experience'
    saveStatus.value = 'dirty'
    errorMessage.value = null
    saveWarnings.value = []
    await router.replace({
      query: { locale, slug, ...(contentType === 'experience' ? { type: 'experience' } : {}) },
    })
  }

  function onBeforeUnload(e: BeforeUnloadEvent): void {
    e.preventDefault()
    e.returnValue = ''
  }

  function syncUnloadGuard(): void {
    if (typeof window === 'undefined') return
    if (saveStatus.value === 'dirty') {
      window.addEventListener('beforeunload', onBeforeUnload)
    } else {
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }

  watch(saveStatus, syncUnloadGuard)

  onScopeDispose(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
    if (flashTimer) clearTimeout(flashTimer)
  })

  return {
    articles,
    currentArticle,
    activeLocale,
    activeSlug,
    activeType,
    viewMode,
    saveStatus,
    errorMessage,
    saveWarnings,
    initialContentHash,
    savedFlash,
    syncSharedLocales,
    fetchArticles,
    loadArticle,
    saveCurrentArticle,
    createNewDraft,
    checkDirty,
  }
}

<script setup lang="ts">
import siteConfig from '~/data/siteConfig.json'
import { BLOG_PAGE_SIZE } from '~/data/blogConfig'
import { generateBreadcrumbSchema } from '~/composables/useJsonLd'
import { runSafeAsync, useOnlineStatus } from '~/composables/useSafeAsync'
import type { FilterCategoryOption } from '~/components/ui/FilterBar.vue'

interface BlogArticleItem {
  _path?: string
  title?: string
  description?: string
  image?: string
  date?: string
  category?: string
  featured?: boolean
  pinned?: boolean
}

const { locale, t } = useI18n()
const { getBlogCategories, getCategoryLabel } = useCategories()
const { isOffline } = useOnlineStatus()
const fetchError = ref<string | null>(null)

const { data: articles, refresh } = await useAsyncData<BlogArticleItem[]>(
  `blog-${locale.value}`,
  async () => {
    fetchError.value = null
    const { data, error } = await runSafeAsync(
      () => queryContent(`/${locale.value}/blog`).find(),
      { context: 'BlogIndexPage', fnName: 'fetchBlogArticles', fallback: [] },
    )
    if (error) {
      fetchError.value = error.message
    }
    return ((data ?? []) as Array<BlogArticleItem & { noindex?: unknown }>).filter(
      (item) => item.noindex !== true && item.noindex !== 'true'
    ) as BlogArticleItem[]
  },
)

const activeCategory = ref<string>('all')
const sortOrder = ref<'newest' | 'oldest'>('newest')
const visibleCount = ref<number>(BLOG_PAGE_SIZE)

watch([activeCategory, sortOrder, locale], () => {
  visibleCount.value = BLOG_PAGE_SIZE
})

function parseDateMs(raw?: string): number {
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : 0
}

const sortOptions = computed(() => [
  { id: 'newest', label: t('blog.sort_newest') },
  { id: 'oldest', label: t('blog.sort_oldest') },
])

const sortedArticles = computed<BlogArticleItem[]>(() => {
  const list = [...(articles.value ?? [])]
  return list.sort((a, b) => {
    if (sortOrder.value === 'oldest') {
      const dateDiff = parseDateMs(a.date) - parseDateMs(b.date)
      if (dateDiff !== 0) return dateDiff
      return (a.title || a._path || '').localeCompare(b.title || b._path || '')
    }

    const aPinned = Boolean(a.featured || a.pinned) ? 1 : 0
    const bPinned = Boolean(b.featured || b.pinned) ? 1 : 0
    if (aPinned !== bPinned) return bPinned - aPinned

    const dateDiff = parseDateMs(b.date) - parseDateMs(a.date)
    if (dateDiff !== 0) return dateDiff

    return (a.title || a._path || '').localeCompare(b.title || b._path || '')
  })
})

const categoryOptions = computed<FilterCategoryOption[]>(() => {
  const all = sortedArticles.value
  const dynamicCats = getBlogCategories()
  const baseOptions: FilterCategoryOption[] = [
    {
      id: 'all',
      label: t('blog.categories.all'),
      count: all.length,
    },
    ...dynamicCats.map((cat) => ({
      id: cat.slug,
      label: getCategoryLabel('blog', cat.slug, locale.value),
      count: all.filter((item) => item.category === cat.slug).length,
    })),
  ]
  return baseOptions.filter((opt) => opt.id === 'all' || (opt.count ?? 0) > 0)
})

const filteredArticles = computed<BlogArticleItem[]>(() => {
  return sortedArticles.value.filter((item) => {
    if (activeCategory.value !== 'all' && item.category !== activeCategory.value) {
      return false
    }
    return true
  })
})

const visibleArticles = computed(() =>
  filteredArticles.value.slice(0, visibleCount.value),
)

const remainingCount = computed(() =>
  Math.max(0, filteredArticles.value.length - visibleArticles.value.length),
)

function loadMore() {
  if (isOffline.value) return
  visibleCount.value += BLOG_PAGE_SIZE
}

function resetFilters() {
  activeCategory.value = 'all'
  sortOrder.value = 'newest'
}

function formatDate(raw?: string): string {
  if (!raw) return ''
  try {
    const dateLocale = locale.value === 'ar' ? 'ar-MA' : locale.value === 'fr' ? 'fr-FR' : 'en-US'
    return new Intl.DateTimeFormat(dateLocale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(raw))
  } catch {
    return raw
  }
}

function categoryLabel(cat?: string): string {
  if (!cat) return ''
  const key = `blog.categories.${cat}`
  const translated = t(key)
  return translated === key ? cat : translated
}

const blogSeo = computed(() => {
  if (locale.value === 'fr') {
    return {
      title: "Guide de Voyage Agadir & Conseils d'Initiés",
      description:
        'Conseils honnêtes, tarifs des excursions et savoir local pour Agadir, Taghazout et Kasbat Souss par des guides locaux.',
    }
  }
  if (locale.value === 'ar') {
    return {
      title: 'دليل السفر إلى أكادير ونصائح محلية',
      description:
        'إرشادات صادقة، أسعار الجولات السياحية، وأسرار الاستكشاف في أكادير وتغازوت وقصبة سوس من مرشدين محليين.',
    }
  }
  return {
    title: 'Agadir Travel Guide & Insider Tips',
    description:
      'Honest travel advice, excursion prices, and local insights for Agadir, Taghazout, and Kasbat Souss from local guides.',
  }
})

const blogCanonicalUrl = computed(() => {
  const base: string = siteConfig.website ?? 'https://www.agadirberbereexperience.com'
  return `${base}/${locale.value}/blog`
})

useSeoMeta({
  title: () => blogSeo.value.title,
  description: () => blogSeo.value.description,
  ogTitle: () => blogSeo.value.title,
  ogDescription: () => blogSeo.value.description,
  ogType: 'website',
  ogUrl: () => blogCanonicalUrl.value,
  twitterCard: 'summary_large_image',
})

const blogBreadcrumbSchema = computed(() =>
  generateBreadcrumbSchema([
    { name: locale.value === 'ar' ? 'الرئيسية' : locale.value === 'fr' ? 'Accueil' : 'Home', url: `/${locale.value}` },
    { name: locale.value === 'ar' ? 'المدونة' : locale.value === 'fr' ? 'Blog' : 'Blog', url: `/${locale.value}/blog` },
  ])
)

useHead(() => {
  if (!blogBreadcrumbSchema.value) return {}
  return {
    script: [
      {
        key: 'blog-breadcrumb-schema',
        type: 'application/ld+json',
        children: JSON.stringify(blogBreadcrumbSchema.value),
      },
    ],
  }
})
</script>

<template>
  <main class="blog-index">
    <div class="container">
      <div class="blog-index-header">
        <span class="eyebrow">{{ $t('blog.eyebrow') }}</span>
        <h1>{{ $t('blog.title') }}</h1>
        <p>{{ $t('blog.subtitle') }}</p>
      </div>

      <UiStatusBanner
        v-if="isOffline"
        tone="warning"
        :message="$t('blog.offline_notice')"
      />

      <UiStatusBanner
        v-else-if="fetchError"
        tone="error"
        :message="fetchError"
        :action-label="$t('blog.reset_filters')"
        @action="refresh()"
      />

      <UiFilterBar
        v-if="sortedArticles.length"
        v-model="activeCategory"
        v-model:sort-value="sortOrder"
        :categories="categoryOptions"
        :sort-options="sortOptions"
        :sort-aria-label="$t('blog.sort_label')"
      />

      <div v-if="visibleArticles.length" class="blog-grid">
        <NuxtLink
          v-for="article in visibleArticles"
          :key="article._path"
          :to="article._path"
          class="blog-card glass-card"
        >
          <div class="blog-card-image" :style="{ backgroundImage: `url(${article.image})` }">
            <span v-if="article.featured || article.pinned" class="blog-card-badge blog-card-badge--featured">
              <AppIcon name="star" />
              {{ $t('blog.featured') }}
            </span>
          </div>
          <div class="blog-card-body">
            <div v-if="article.category || article.date" class="blog-card-meta">
              <span v-if="article.category" class="blog-card-category">
                {{ categoryLabel(article.category) }}
              </span>
              <time v-if="article.date" :datetime="article.date" class="blog-card-date">
                {{ formatDate(article.date) }}
              </time>
            </div>
            <h2>{{ article.title }}</h2>
            <p>{{ article.description }}</p>
            <span class="blog-card-more">
              {{ $t('blog.read_more') }}
              <AppIcon name="arrow-right" class="blog-card-arrow" />
            </span>
          </div>
        </NuxtLink>
      </div>

      <UiStatusBanner
        v-else-if="sortedArticles.length"
        tone="empty"
        :message="$t('blog.no_results')"
        :action-label="$t('blog.reset_filters')"
        @action="resetFilters"
      />

      <UiStatusBanner
        v-else
        tone="empty"
        :message="$t('blog.empty')"
      />

      <UiLoadMoreButton
        v-if="remainingCount > 0"
        :remaining-count="remainingCount"
        :is-offline="isOffline"
        :label="$t('blog.load_more')"
        :offline-label="$t('blog.offline_notice')"
        @load-more="loadMore"
      />
    </div>
  </main>
</template>

<style scoped lang="scss">
.blog-index {
  padding-top: 8rem;
  padding-bottom: 5rem;
  min-height: 70vh;

  .blog-index-header {
    text-align: center;
    max-width: 700px;
    margin: 0 auto 3rem;

    .eyebrow {
      display: inline-block;
      font-size: 0.75rem;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 1rem;
    }

    h1 {
      font-family: var(--font-heading);
      font-size: clamp(2.2rem, 5vw, 3.5rem);
      font-weight: 300;
      color: var(--text-primary);
      margin-bottom: 1rem;
    }

    p {
      color: var(--text-secondary);
      font-size: 1.1rem;
      font-weight: 300;
      line-height: 1.6;
    }
  }

  .blog-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 2rem;
    max-width: 1100px;
    margin: 0 auto;
  }

  .blog-card {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 0;
    text-decoration: none;
    transition: all 0.4s cubic-bezier(0.22, 1, 0.36, 1);

    &:hover {
      transform: translateY(-8px);
      border-color: var(--accent);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);

      .blog-card-image {
        transform: scale(1.06);
      }

      .blog-card-arrow {
        transform: translateX(4px);
      }
    }

    .blog-card-image {
      position: relative;
      height: 200px;
      background-size: cover;
      background-position: center;
      transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .blog-card-badge--featured {
      position: absolute;
      top: 0.9rem;
      inset-inline-start: 0.9rem;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.3rem 0.75rem;
      border-radius: 999px;
      background: rgba(10, 14, 26, 0.82);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(201, 168, 124, 0.5);
      color: var(--accent);
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .blog-card-body {
      padding: 1.4rem 1.75rem 1.75rem;
      display: flex;
      flex-direction: column;
      flex: 1;

      .blog-card-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.7rem;
        font-size: 0.76rem;
      }

      .blog-card-category {
        color: var(--accent);
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .blog-card-date {
        color: var(--text-secondary);
        font-weight: 300;
      }

      h2 {
        font-family: var(--font-heading);
        font-size: 1.35rem;
        font-weight: 400;
        color: var(--text-primary);
        margin-bottom: 0.75rem;
        line-height: 1.3;
      }

      p {
        color: var(--text-secondary);
        font-size: 0.92rem;
        font-weight: 300;
        line-height: 1.6;
        margin-bottom: 1.25rem;
        flex: 1;
      }

      .blog-card-more {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        color: var(--accent);
        font-size: 0.85rem;
        font-weight: 500;
        letter-spacing: 0.05em;

        .blog-card-arrow {
          transition: transform 0.3s ease;
        }
      }
    }
  }
}

[dir="rtl"] {
  .blog-card {
    .blog-card-arrow {
      transform: scaleX(-1);
    }

    &:hover .blog-card-arrow {
      transform: scaleX(-1) translateX(4px);
    }
  }
}
</style>

<script setup lang="ts">
import ContentTrustBadges from '~/components/content/TrustBadges.vue'
import ContentMapEmbed from '~/components/content/MapEmbed.vue'
import siteConfig from '~/data/siteConfig.json'
import { cloudinaryImage } from '~/utils/cloudinary'
import { parseMadPrice } from '~/composables/useCurrency'
import { runSafeAsync, useOnlineStatus } from '~/composables/useSafeAsync'
import {
  buildWhatsAppUrl,
  getGeneralInquiryUrl,
  normalizeLocale,
} from '~/composables/useWhatsApp'
import {
  generateBreadcrumbSchema,
  generateFaqPageSchema,
  generateServicesItemListSchema,
} from '~/composables/useJsonLd'
import type {
  FilterCategoryOption,
  FilterSortOption,
} from '~/components/ui/FilterBar.vue'

interface ExperienceItem {
  _path?: string
  title?: string
  description?: string
  image?: string
  price?: number | string
  duration?: string
  category?: string
}

const RECOMMENDED_ORDER = [
  'quad-biking',
  'buggy-off-road',
  'cooking-class',
  'horse-riding',
  'camel-trekking',
  'pottery-workshop',
]

const { locale, t } = useI18n()
const { getExperienceCategories, getCategoryLabel } = useCategories()
const localePath = useLocalePath()
const { handleBooking } = useBooking()
const { isOffline } = useOnlineStatus()
const fetchError = ref<string | null>(null)

const { data: experiences, refresh } = await useAsyncData<ExperienceItem[]>(
  `services-catalog-${locale.value}`,
  async () => {
    fetchError.value = null
    const { data, error } = await runSafeAsync(
      () => queryContent(`/${locale.value}/experiences`).find(),
      { context: 'ServicesPage', fnName: 'fetchExperiences', fallback: [] },
    )
    if (error) {
      fetchError.value = error.message
    }
    return ((data ?? []) as Array<ExperienceItem & { noindex?: unknown }>).filter(
      (item) => item.noindex !== true && item.noindex !== 'true'
    ) as ExperienceItem[]
  },
)

const activeCategory = ref<string>('all')
const sortOrder = ref<'recommended' | 'price-asc' | 'price-desc'>('recommended')

function extractSlug(path?: string): string {
  if (!path) return ''
  const parts = path.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? ''
}

const categoryOptions = computed<FilterCategoryOption[]>(() => {
  const all = experiences.value ?? []
  const dynamicCats = getExperienceCategories()
  const baseOptions: FilterCategoryOption[] = [
    {
      id: 'all',
      label: t('services_page.categories.all'),
      count: all.length,
    },
    ...dynamicCats.map((cat) => ({
      id: cat.slug,
      label: getCategoryLabel('experiences', cat.slug, locale.value),
      count: all.filter((item) => item.category === cat.slug).length,
    })),
  ]
  return baseOptions.filter((opt) => opt.id === 'all' || (opt.count ?? 0) > 0)
})

const sortOptions = computed<FilterSortOption[]>(() => [
  { id: 'recommended', label: t('services_page.sort_recommended') },
  { id: 'price-asc', label: t('services_page.sort_price_asc') },
  { id: 'price-desc', label: t('services_page.sort_price_desc') },
])

const filteredExperiences = computed<ExperienceItem[]>(() => {
  const base = (experiences.value ?? []).filter((item) => {
    if (activeCategory.value !== 'all' && item.category !== activeCategory.value) {
      return false
    }
    return true
  })

  return [...base].sort((a, b) => {
    if (sortOrder.value === 'price-asc' || sortOrder.value === 'price-desc') {
      const pa = parseMadPrice(a.price) ?? 0
      const pb = parseMadPrice(b.price) ?? 0
      return sortOrder.value === 'price-asc' ? pa - pb : pb - pa
    }
    const idxA = RECOMMENDED_ORDER.indexOf(extractSlug(a._path))
    const idxB = RECOMMENDED_ORDER.indexOf(extractSlug(b._path))
    const rankA = idxA === -1 ? 999 : idxA
    const rankB = idxB === -1 ? 999 : idxB
    return rankA - rankB
  })
})

function categoryLabel(cat?: string): string {
  return getCategoryLabel('experiences', cat, locale.value)
}

function bookingUrlFor(exp: ExperienceItem): string {
  const base: string = siteConfig.website ?? 'https://www.agadirberbereexperience.com'
  const slug = extractSlug(exp._path)
  return buildWhatsAppUrl(
    {
      id: slug,
      title: exp.title,
      price: exp.price,
      url: exp._path ? `${base}${exp._path}` : undefined,
    },
    normalizeLocale(locale.value),
  )
}

const conciergeUrl = computed(() => getGeneralInquiryUrl(normalizeLocale(locale.value)))

const guidePersonas = computed(() => [
  {
    id: 'adrenaline',
    icon: 'mountain',
    title: t('services_page.guides.adrenaline_title'),
    desc: t('services_page.guides.adrenaline_desc'),
    links: [
      {
        label: locale.value === 'ar' ? 'كواد' : 'Quad Biking',
        to: localePath('/experiences/quad-biking'),
      },
      {
        label: locale.value === 'ar' ? 'بوجي' : 'Buggy Off-Road',
        to: localePath('/experiences/buggy-off-road'),
      },
    ],
  },
  {
    id: 'culture',
    icon: 'gift',
    title: t('services_page.guides.culture_title'),
    desc: t('services_page.guides.culture_desc'),
    links: [
      {
        label:
          locale.value === 'ar'
            ? 'ورشة الطبخ'
            : locale.value === 'fr'
              ? 'Cours de Cuisine'
              : 'Cooking Class',
        to: localePath('/experiences/cooking-class'),
      },
      {
        label:
          locale.value === 'ar'
            ? 'ورشة الفخار'
            : locale.value === 'fr'
              ? 'Atelier Poterie'
              : 'Pottery Workshop',
        to: localePath('/experiences/pottery-workshop'),
      },
    ],
  },
  {
    id: 'sunset',
    icon: 'star',
    title: t('services_page.guides.sunset_title'),
    desc: t('services_page.guides.sunset_desc'),
    links: [
      {
        label:
          locale.value === 'ar'
            ? 'ركوب الخيل'
            : locale.value === 'fr'
              ? 'Balade à Cheval'
              : 'Horse Riding',
        to: localePath('/experiences/horse-riding'),
      },
      {
        label:
          locale.value === 'ar'
            ? 'ركوب الجمال'
            : locale.value === 'fr'
              ? 'Méharée Chameau'
              : 'Camel Trekking',
        to: localePath('/experiences/camel-trekking'),
      },
    ],
  },
])

function resetFilters() {
  activeCategory.value = 'all'
  sortOrder.value = 'recommended'
}

const canonicalUrl = computed(() => {
  const base: string = siteConfig.website ?? 'https://www.agadirberbereexperience.com'
  return `${base}/${locale.value}/services`
})

useSeoMeta({
  title: () => t('services_page.seo_title'),
  description: () => t('services_page.seo_description'),
  ogTitle: () => t('services_page.seo_title'),
  ogDescription: () => t('services_page.seo_description'),
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})

const servicesFaqs = computed(() => {
  if (locale.value === 'fr') {
    return [
      {
        question: 'Le transfert depuis les hôtels d’Agadir et de Taghazout est-il inclus ?',
        answer: 'Oui, la prise en charge aller-retour climatisée est incluse gratuitement depuis tous les hôtels d’Agadir, d’Anza, de Tamraght et de Taghazout.',
      },
      {
        question: 'Les prix sont-ils fixes et sans commission intermédiaire ?',
        answer: 'Oui. Vous réservez directement avec notre équipe amazighe à Kasbat Souss au tarif local fixe en MAD, EUR ou USD sans commission d’hôtel ni de courtier.',
      },
      {
        question: 'Quelle est la politique d’annulation et de paiement ?',
        answer: 'Annulation ou report 100 % gratuit jusqu’à 24 heures avant le départ. Vous réglez sur place en espèces (MAD, EUR, USD) le jour de l’expérience.',
      },
      {
        question: 'Faut-il un permis de conduire pour le Quad ou le Buggy ?',
        answer: 'Aucun permis n’est requis pour nos Quads automatiques encadrés (dès 16 ans). Un permis de conduire valide est obligatoire pour conduire le Buggy 2 places.',
      },
    ]
  }
  if (locale.value === 'ar') {
    return [
      {
        question: 'هل النقل من فنادق أكادير وتغازوت مشمول مجاناً؟',
        answer: 'نعم، النقل ذهاباً وإياباً بسيارة مكيفة مشمول مجاناً من جميع فنادق ومنتجعات أكادير، أنزا، تمراغت وتغازوت.',
      },
      {
        question: 'هل الأسعار ثابتة ومباشرة بدون عمولات وسطاء؟',
        answer: 'نعم، تحجز مباشرة مع فريقنا الأمازيغي في قصبة سوس بالأسعار المحلية الثابتة بالدرهم المغربي أو اليورو أو الدولار دون أي عمولة إضافية.',
      },
      {
        question: 'ما هي سياسة الإلغاء والدفع؟',
        answer: 'إلغاء أو تعديل الموعد مجاني 100٪ حتى 24 ساعة قبل النشاط. يتم الدفع محلياً نقداً (درهم، يورو، دولار) يوم الجولة.',
      },
      {
        question: 'هل يلزم رخصة قيادة لجولات الكواد أو الباغي؟',
        answer: 'لا تُطلب رخصة قيادة لقيادة الكواد الأوتوماتيكي برفقة المرشد (من سن 16 سنة فما فوق)، بينما يُشترط توفر رخصة قيادة سارية المفعول لسائق الباغي.',
      },
    ]
  }
  return [
    {
      question: 'Is hotel pickup included from Agadir and Taghazout?',
      answer: 'Yes. Free round-trip air-conditioned transfers are included from all hotels and resorts across Agadir, Anza, Tamraght, and Taghazout.',
    },
    {
      question: 'Are tour prices fixed with zero hotel or agency commissions?',
      answer: 'Yes. Booking directly with our local Amazigh basecamp at Kasbat Souss guarantees flat transparent MAD, EUR, and USD rates with no middleman markups.',
    },
    {
      question: 'What is the cancellation and payment policy?',
      answer: 'Enjoy 100% free cancellation or rescheduling up to 24 hours before pickup. Pay in person on arrival in MAD, EUR, or USD.',
    },
    {
      question: 'Do I need a driver’s license for Quad biking or the Buggy safari?',
      answer: 'No license is required for our guided automatic Quads (minimum driver age 16). A valid car driver’s license is required to drive the 2-seater off-road Buggy.',
    },
  ]
})

const servicesBreadcrumbSchema = computed(() =>
  generateBreadcrumbSchema([
    { name: locale.value === 'ar' ? 'الرئيسية' : locale.value === 'fr' ? 'Accueil' : 'Home', url: `/${locale.value}` },
    { name: t('nav.services'), url: `/${locale.value}/services` },
  ])
)

const servicesFaqSchema = computed(() => generateFaqPageSchema(servicesFaqs.value))

const itemListSchema = computed(() =>
  generateServicesItemListSchema(
    (experiences.value ?? []).map((exp) => ({
      title: exp.title,
      description: exp.description,
      image: exp.image,
      price: exp.price,
      url: exp._path,
    })),
    t('services_page.title'),
  ),
)

useHead(() => {
  const scripts: { key: string; type: 'application/ld+json'; children: string }[] = []
  if (itemListSchema.value) {
    scripts.push({
      key: 'services-item-list-schema',
      type: 'application/ld+json',
      children: JSON.stringify(itemListSchema.value),
    })
  }
  if (servicesBreadcrumbSchema.value) {
    scripts.push({
      key: 'services-breadcrumb-schema',
      type: 'application/ld+json',
      children: JSON.stringify(servicesBreadcrumbSchema.value),
    })
  }
  if (servicesFaqSchema.value) {
    scripts.push({
      key: 'services-faq-schema',
      type: 'application/ld+json',
      children: JSON.stringify(servicesFaqSchema.value),
    })
  }
  return { script: scripts }
})
</script>

<template>
  <main class="services-page">
    <!-- Editorial Hero -->
    <section class="services-hero">
      <div class="container services-hero__inner">
        <span class="eyebrow">{{ $t('services_page.eyebrow') }}</span>
        <h1>{{ $t('services_page.title') }}</h1>
        <p class="services-hero__subtitle">{{ $t('services_page.subtitle') }}</p>
        <div class="services-hero__trust">
          <ContentTrustBadges />
        </div>
      </div>
    </section>

    <!-- Interactive Catalog -->
    <section class="services-catalog">
      <div class="container">
        <UiStatusBanner
          v-if="isOffline"
          tone="warning"
          :message="$t('blog.offline_notice')"
        />

        <UiStatusBanner
          v-else-if="fetchError"
          tone="error"
          :message="fetchError"
          :action-label="$t('services_page.retry')"
          @action="refresh()"
        />

        <UiFilterBar
          v-if="experiences?.length"
          v-model="activeCategory"
          v-model:sort-value="sortOrder"
          :categories="categoryOptions"
          :sort-options="sortOptions"
          :sort-aria-label="$t('services_page.sort_label')"
        />

        <div v-if="filteredExperiences.length" class="services-grid">
          <article
            v-for="exp in filteredExperiences"
            :key="exp._path"
            class="svc-card glass-card"
          >
            <NuxtLink :to="exp._path" class="svc-card__media">
              <img
                :src="cloudinaryImage(exp.image, 'w_700,c_limit')"
                :alt="exp.title"
                class="svc-card__img"
                loading="lazy"
                decoding="async"
                width="700"
                height="460"
              />
              <div class="svc-card__gradient"></div>
              <span v-if="exp.category" class="svc-card__badge">
                {{ categoryLabel(exp.category) }}
              </span>
            </NuxtLink>

            <div class="svc-card__body">
              <div class="svc-card__meta">
                <UiPriceDisplay :price="exp.price" size="lg" class="svc-card__price" />
                <span v-if="exp.duration" class="svc-card__duration">
                  <AppIcon name="clock" />
                  {{ exp.duration }}
                </span>
              </div>

              <h2 class="svc-card__title">
                <NuxtLink :to="exp._path">{{ exp.title }}</NuxtLink>
              </h2>

              <p class="svc-card__desc">{{ exp.description }}</p>

              <div class="svc-card__actions">
                <NuxtLink :to="exp._path" class="svc-btn svc-btn--primary">
                  <span>{{ $t('services_page.explore_details') }}</span>
                  <AppIcon name="arrow-right" class="svc-btn__arrow" />
                </NuxtLink>
                <a
                  :href="bookingUrlFor(exp)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="svc-btn svc-btn--whatsapp"
                  @click.prevent="handleBooking(exp)"
                >
                  <AppIcon name="whatsapp" />
                  <span>{{ $t('services_page.book_whatsapp') }}</span>
                </a>
              </div>
            </div>
          </article>
        </div>

        <UiStatusBanner
          v-else-if="experiences?.length"
          tone="empty"
          :message="$t('services_page.no_results')"
          :action-label="$t('services_page.reset_filters')"
          @action="resetFilters"
        />

        <UiStatusBanner
          v-else-if="!fetchError"
          tone="empty"
          :message="$t('services_page.empty')"
        />
      </div>
    </section>

    <!-- Quick Matcher Guide Strip -->
    <section class="services-matcher">
      <div class="container">
        <div class="section-intro">
          <span class="eyebrow">{{ $t('services_page.guide_eyebrow') }}</span>
          <h2>{{ $t('services_page.guide_title') }}</h2>
          <p>{{ $t('services_page.guide_subtitle') }}</p>
        </div>

        <div class="matcher-grid">
          <div v-for="persona in guidePersonas" :key="persona.id" class="matcher-card glass-card">
            <div class="matcher-card__icon">
              <AppIcon :name="persona.icon" />
            </div>
            <h3>{{ persona.title }}</h3>
            <p>{{ persona.desc }}</p>
            <div class="matcher-card__links">
              <NuxtLink
                v-for="lnk in persona.links"
                :key="lnk.to"
                :to="lnk.to"
                class="matcher-link"
              >
                <span>{{ lnk.label }}</span>
                <AppIcon name="arrow-right" class="matcher-link__arrow" />
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Basecamp Location & Pickup Clarity -->
    <section class="services-logistics">
      <div class="container">
        <div class="logistics-grid">
          <div class="logistics-info glass-card">
            <span class="eyebrow">{{ $t('services_page.logistics_eyebrow') }}</span>
            <h2>{{ $t('services_page.logistics_title') }}</h2>
            <p class="logistics-subtitle">{{ $t('services_page.logistics_subtitle') }}</p>

            <ul class="logistics-list">
              <li>
                <span class="logistics-icon"><AppIcon name="map-marker-alt" /></span>
                <div>
                  <strong>{{ $t('services_page.basecamp_label') }}</strong>
                  <span>{{ $t('services_page.basecamp_value') }}</span>
                </div>
              </li>
              <li>
                <span class="logistics-icon"><AppIcon name="map-marked-alt" /></span>
                <div>
                  <strong>{{ $t('services_page.pickup_label') }}</strong>
                  <span>{{ $t('services_page.pickup_value') }}</span>
                </div>
              </li>
              <li>
                <span class="logistics-icon"><AppIcon name="shield-alt" /></span>
                <div>
                  <strong>{{ $t('services_page.cancellation_label') }}</strong>
                  <span>{{ $t('services_page.cancellation_value') }}</span>
                </div>
              </li>
            </ul>

            <a
              :href="conciergeUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="logistics-cta"
              @click.prevent="handleBooking()"
            >
              <AppIcon name="whatsapp" />
              <span>{{ $t('services_page.concierge_cta') }}</span>
            </a>
          </div>

          <div class="logistics-map">
            <ContentMapEmbed :title="$t('services_page.map_title')" />
          </div>
        </div>
      </div>
    </section>

    <!-- Booking FAQ Accordion (AEO + Tourist Clarity) -->
    <section class="services-faq" aria-label="Frequently Asked Questions">
      <div class="container">
        <div class="services-faq__inner">
          <h2>{{ locale === 'ar' ? 'الأسئلة الشائعة حول الحجز' : locale === 'fr' ? 'Questions Fréquentes sur les Réservations' : 'Booking Questions & Answers' }}</h2>
          <div class="services-faq__list">
            <details v-for="(faq, idx) in servicesFaqs" :key="idx" class="faq-item glass-card">
              <summary class="faq-item__q">{{ faq.question }}</summary>
              <p class="faq-item__a">{{ faq.answer }}</p>
            </details>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss">
.services-page {
  padding-top: 7.5rem;
  padding-bottom: 5rem;
}

.eyebrow {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 0.85rem;
}

.services-hero {
  text-align: center;
  padding: 1.5rem 0 2.5rem;

  &__inner {
    max-width: 780px;
    margin: 0 auto;
  }

  h1 {
    font-family: var(--font-heading);
    font-size: clamp(2.2rem, 5vw, 3.6rem);
    font-weight: 300;
    color: var(--text-primary);
    line-height: 1.15;
    margin: 0 0 1rem;
  }

  &__subtitle {
    color: var(--text-secondary);
    font-size: 1.08rem;
    font-weight: 300;
    line-height: 1.65;
    margin: 0 auto;
    max-width: 620px;
  }

  &__trust {
    margin-top: 1.75rem;

    :deep(.trust-badges) {
      margin: 0 auto;
    }
  }
}

.services-catalog {
  padding: 1rem 0 4rem;
}

.services-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.75rem;
  max-width: 1140px;
  margin: 0 auto;

  @media (min-width: 640px) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (min-width: 1024px) {
    grid-template-columns: repeat(3, 1fr);
  }
}

.svc-card {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease, box-shadow 0.35s ease;

  &:hover {
    transform: translateY(-6px);
    border-color: rgba(201, 168, 124, 0.5);
    box-shadow: 0 22px 55px rgba(0, 0, 0, 0.42);

    .svc-card__img {
      transform: scale(1.06);
    }

    .svc-btn__arrow {
      transform: translateX(3px);
    }
  }

  &__media {
    position: relative;
    display: block;
    height: 220px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.04);
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
  }

  &__gradient {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(10, 14, 26, 0.1) 0%, rgba(10, 14, 26, 0.72) 100%);
  }

  &__badge {
    position: absolute;
    top: 0.9rem;
    inset-inline-start: 0.9rem;
    padding: 0.32rem 0.8rem;
    border-radius: 999px;
    background: rgba(10, 14, 26, 0.78);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(201, 168, 124, 0.42);
    color: var(--accent);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  &__body {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding: 1.5rem;
  }

  &__meta {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }

  &__duration {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--text-secondary);
    font-size: 0.82rem;
    font-weight: 400;

    .app-icon {
      color: var(--accent);
    }
  }

  &__title {
    font-family: var(--font-heading);
    font-size: 1.38rem;
    font-weight: 400;
    line-height: 1.28;
    margin: 0 0 0.65rem;

    a {
      color: var(--text-primary);
      text-decoration: none;
      transition: color 0.25s ease;

      &:hover {
        color: var(--accent);
      }
    }
  }

  &__desc {
    color: var(--text-secondary);
    font-size: 0.92rem;
    font-weight: 300;
    line-height: 1.6;
    margin: 0 0 1.4rem;
    flex: 1;
  }

  &__actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;

    @media (max-width: 420px) {
      grid-template-columns: 1fr;
    }
  }
}

.svc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.72rem 0.9rem;
  min-height: 44px;
  border-radius: 60px;
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.25s ease;

  &--primary {
    background: var(--accent);
    color: #0a0e1a;

    &:hover {
      filter: brightness(1.08);
    }
  }

  &--whatsapp {
    background: rgba(37, 211, 102, 0.14);
    border: 1px solid rgba(37, 211, 102, 0.45);
    color: #4ade80;

    &:hover {
      background: #25D366;
      border-color: #25D366;
      color: #fff;
    }
  }

  &__arrow {
    transition: transform 0.25s ease;
  }
}

.services-matcher {
  padding: 3rem 0;
}

.section-intro {
  text-align: center;
  max-width: 660px;
  margin: 0 auto 2.5rem;

  h2 {
    font-family: var(--font-heading);
    font-size: clamp(1.75rem, 3.5vw, 2.5rem);
    font-weight: 300;
    color: var(--text-primary);
    margin: 0 0 0.75rem;
  }

  p {
    color: var(--text-secondary);
    font-size: 0.98rem;
    font-weight: 300;
    line-height: 1.6;
    margin: 0;
  }
}

.matcher-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  max-width: 1140px;
  margin: 0 auto;

  @media (min-width: 768px) {
    grid-template-columns: repeat(3, 1fr);
  }
}

.matcher-card {
  display: flex;
  flex-direction: column;
  padding: 1.75rem;

  &__icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(201, 168, 124, 0.12);
    border: 1px solid rgba(201, 168, 124, 0.35);
    color: var(--accent);
    font-size: 1.15rem;
    margin-bottom: 1.1rem;
  }

  h3 {
    font-family: var(--font-heading);
    font-size: 1.25rem;
    font-weight: 400;
    color: var(--text-primary);
    margin: 0 0 0.55rem;
  }

  p {
    color: var(--text-secondary);
    font-size: 0.9rem;
    font-weight: 300;
    line-height: 1.6;
    margin: 0 0 1.25rem;
    flex: 1;
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
  }
}

.matcher-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--accent);
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;

  &:hover {
    text-decoration: underline;

    .matcher-link__arrow {
      transform: translateX(3px);
    }
  }

  &__arrow {
    font-size: 0.75rem;
    transition: transform 0.25s ease;
  }
}

.services-logistics {
  padding: 3rem 0 1rem;
}

.logistics-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
  max-width: 1140px;
  margin: 0 auto;
  align-items: center;

  @media (min-width: 960px) {
    grid-template-columns: 1fr 1.15fr;
  }
}

.logistics-info {
  padding: 2rem;

  h2 {
    font-family: var(--font-heading);
    font-size: clamp(1.65rem, 3vw, 2.2rem);
    font-weight: 300;
    color: var(--text-primary);
    margin: 0 0 0.75rem;
  }
}

.logistics-subtitle {
  color: var(--text-secondary);
  font-size: 0.95rem;
  font-weight: 300;
  line-height: 1.6;
  margin: 0 0 1.5rem;
}

.logistics-list {
  list-style: none;
  padding: 0;
  margin: 0 0 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;

  li {
    display: flex;
    align-items: flex-start;
    gap: 0.9rem;

    strong {
      display: block;
      color: var(--text-primary);
      font-size: 0.92rem;
      font-weight: 600;
      margin-bottom: 0.15rem;
    }

    span {
      display: block;
      color: var(--text-secondary);
      font-size: 0.86rem;
      font-weight: 300;
      line-height: 1.5;
    }
  }
}

.logistics-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(201, 168, 124, 0.12);
  color: var(--accent);
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.logistics-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.85rem 1.75rem;
  min-height: 48px;
  border-radius: 60px;
  background: #25D366;
  color: #fff;
  font-size: 0.92rem;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 8px 24px rgba(37, 211, 102, 0.3);
  transition: transform 0.25s ease, background 0.25s ease;

  &:hover {
    background: #20bd5a;
    transform: translateY(-2px);
  }
}

.logistics-map {
  :deep(.map-embed) {
    margin: 0;
  }
}

.services-faq {
  padding: 1rem 0 1.5rem;

  &__inner {
    max-width: 860px;
    margin: 0 auto;

    h2 {
      font-family: var(--font-heading);
      font-size: clamp(1.5rem, 3vw, 2rem);
      font-weight: 400;
      color: var(--text-primary);
      text-align: center;
      margin: 0 0 1.35rem;
    }
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
}

.faq-item {
  padding: 0.25rem 1.25rem;
  border-radius: 14px;

  &__q {
    cursor: pointer;
    padding: 0.9rem 0;
    font-weight: 600;
    font-size: 0.96rem;
    color: var(--text-primary);
    list-style: none;
  }

  &__a {
    margin: 0 0 1rem;
    color: var(--text-secondary);
    font-size: 0.9rem;
    line-height: 1.6;
  }
}

[dir="rtl"] {
  .svc-btn__arrow,
  .matcher-link__arrow {
    transform: scaleX(-1);
  }

  .svc-card:hover .svc-btn__arrow,
  .matcher-link:hover .matcher-link__arrow {
    transform: scaleX(-1) translateX(3px);
  }
}
</style>

<template>
  <section class="settings-hub" aria-label="Site settings control center">
    <UiStatusBanner
      v-if="isOffline"
      tone="warning"
      title="Offline mode detected"
      message="Settings and health checks require network connectivity."
    />

    <UiStatusBanner
      v-else-if="errorMessage"
      tone="error"
      title="Settings operation failed"
      :message="errorMessage"
      action-label="Reload"
      @action="loadAll"
    />

    <UiStatusBanner
      v-else-if="successBanner"
      tone="info"
      :title="successBanner.title"
      :message="successBanner.message"
    />

    <!-- 5-Section Settings Sub-Navigation -->
    <div class="settings-tabs" role="tablist" aria-label="Settings Control Center sections">
      <button
        v-for="tab in SETTINGS_TABS"
        :key="tab.id"
        type="button"
        role="tab"
        class="settings-tab-btn"
        :class="{ 'settings-tab-btn--active': activeTab === tab.id }"
        :aria-selected="activeTab === tab.id"
        @click="activeTab = tab.id"
      >
        <AdminIcon :name="tab.icon" :size="15" />
        <span>{{ tab.label }}</span>
      </button>
    </div>

    <div v-if="settingsLoading" class="settings-loading settings-card">Loading control center…</div>

    <template v-else-if="currency && site && categories && seo">
      <!-- 1. Business & Contact -->
      <section v-if="activeTab === 'business'" class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Business Identity, Contact &amp; Maps</h2>
            <p class="card-sub">Single source of truth (`data/siteConfig.json`) driving WhatsApp CTAs, pickup zones, Footer &amp; Map embeds.</p>
          </div>
        </div>

        <div class="field-grid">
          <label class="field-box">
            <span class="field-label">Brand Name</span>
            <input v-model="site.brandName" type="text" class="field-input" dir="auto" placeholder="Agadir Berber Experience" />
          </label>

          <label class="field-box">
            <span class="field-label">Phone Display Number</span>
            <input v-model="site.phone" type="text" class="field-input" dir="ltr" placeholder="+212615884469" />
          </label>

          <label class="field-box">
            <span class="field-label">WhatsApp Booking Number</span>
            <input v-model="site.whatsapp.number" type="text" class="field-input" dir="ltr" placeholder="+212615884469" />
          </label>

          <label class="field-box">
            <span class="field-label">Website Canonical URL</span>
            <input v-model="site.website" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box field-box--full">
            <span class="field-label">Default WhatsApp Greeting Template</span>
            <input
              v-model="site.whatsappGreeting"
              type="text"
              class="field-input"
              dir="auto"
              placeholder="Hello! I would like to book an Agadir experience."
            />
          </label>

          <label class="field-box">
            <span class="field-label">Primary Email</span>
            <input v-model="site.email.primary" type="email" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Alternate Email</span>
            <input v-model="site.email.alternate" type="email" class="field-input" dir="ltr" />
          </label>

          <label class="field-box field-box--full">
            <span class="field-label">Kasbat Souss Basecamp Address</span>
            <input v-model="site.address" type="text" class="field-input" dir="auto" placeholder="Kasbat Souss, Bensergaw, Agadir 80000, Morocco" />
          </label>

          <label class="field-box field-box--full">
            <span class="field-label">Free Hotel Pickup Areas (comma-separated)</span>
            <input v-model="pickupAreasInput" type="text" class="field-input" dir="auto" placeholder="Agadir, Anza, Tamraght, Taghazout" />
          </label>

          <label class="field-box">
            <span class="field-label">Instagram URL</span>
            <input v-model="site.social.instagram" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Facebook URL</span>
            <input v-model="site.social.facebook" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">YouTube URL</span>
            <input v-model="site.social.youtube" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">TikTok URL (optional)</span>
            <input v-model="site.social.tiktok" type="url" class="field-input" dir="ltr" placeholder="https://www.tiktok.com/@..." />
          </label>

          <label class="field-box">
            <span class="field-label">TripAdvisor URL (optional)</span>
            <input v-model="site.social.tripadvisor" type="url" class="field-input" dir="ltr" placeholder="https://www.tripadvisor.com/..." />
          </label>

          <label class="field-box">
            <span class="field-label">Google Maps Share URL</span>
            <input v-model="site.map.url" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box field-box--full">
            <span class="field-label">Google Maps Embed URL</span>
            <input v-model="site.map.embedUrl" type="url" class="field-input" dir="ltr" />
          </label>
        </div>
      </section>

      <!-- 2. Currency & Group Discounts -->
      <section v-if="activeTab === 'currency'" class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Currency Conversion &amp; Group Discounts</h2>
            <p class="card-sub">Single source of truth (`data/currencyConfig.json`) driving `:price`, Hero, tables &amp; Booking cards.</p>
          </div>
        </div>

        <div class="field-grid">
          <label class="field-box">
            <span class="field-label">Base Currency (Locked)</span>
            <input :value="currency.baseCurrency" type="text" class="field-input field-input--locked" readonly />
          </label>

          <label class="field-box">
            <span class="field-label">Default Visitor Currency</span>
            <select v-model="currency.defaultDisplay" class="field-input">
              <option value="EUR">EUR (€)</option>
              <option value="MAD">MAD (Moroccan Dirham)</option>
              <option value="USD">USD ($)</option>
            </select>
          </label>

          <label class="field-box">
            <span class="field-label">1 MAD in EUR Rate</span>
            <input v-model.number="currency.rates.EUR" type="number" step="0.001" min="0.001" max="10" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">1 MAD in USD Rate</span>
            <input v-model.number="currency.rates.USD" type="number" step="0.001" min="0.001" max="10" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">MAD Symbol</span>
            <input v-model="currency.symbols.MAD" type="text" maxlength="10" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">EUR Symbol</span>
            <input v-model="currency.symbols.EUR" type="text" maxlength="10" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">USD Symbol</span>
            <input v-model="currency.symbols.USD" type="text" maxlength="10" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Group Discount (MAD per guest)</span>
            <input v-model.number="currency.groupDiscountMad" type="number" min="0" max="10000" step="5" class="field-input" dir="ltr" placeholder="50" />
          </label>

          <label class="field-box">
            <span class="field-label">Minimum Group Size</span>
            <input v-model.number="currency.groupMinSize" type="number" min="2" max="50" step="1" class="field-input" dir="ltr" placeholder="5" />
          </label>
        </div>
      </section>

      <!-- 3. Categories Manager -->
      <section v-if="activeTab === 'categories'" class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Dynamic Categories Manager</h2>
            <p class="card-sub">Edit multilingual labels or add/remove Blog &amp; Experience categories (`data/categoriesConfig.json`).</p>
          </div>
        </div>

        <div class="cat-group">
          <div class="cat-group-head">
            <h3>Blog Categories ({{ categories.blog.length }})</h3>
            <button type="button" class="secondary-btn" @click="addCategory('blog')">
              <AdminIcon name="plus" :size="15" />
              <span>Add Blog Category</span>
            </button>
          </div>

          <div class="cat-rows">
            <div v-for="(cat, idx) in categories.blog" :key="`blog-${idx}`" class="cat-row">
              <label class="field-box">
                <span class="field-label">Slug</span>
                <input v-model="cat.slug" type="text" class="field-input" dir="ltr" placeholder="surf-guides" />
              </label>
              <label class="field-box">
                <span class="field-label">English</span>
                <input v-model="cat.labels.en" type="text" class="field-input" />
              </label>
              <label class="field-box">
                <span class="field-label">French</span>
                <input v-model="cat.labels.fr" type="text" class="field-input" />
              </label>
              <label class="field-box">
                <span class="field-label">Arabic</span>
                <input v-model="cat.labels.ar" type="text" class="field-input" dir="rtl" />
              </label>
              <button
                type="button"
                class="cat-remove-btn"
                :disabled="categories.blog.length <= 1"
                aria-label="Remove blog category"
                @click="removeCategory('blog', idx)"
              >
                <AdminIcon name="trash" :size="15" />
              </button>
            </div>
          </div>
        </div>

        <div class="cat-group">
          <div class="cat-group-head">
            <h3>Experience Categories ({{ categories.experiences.length }})</h3>
            <button type="button" class="secondary-btn" @click="addCategory('experiences')">
              <AdminIcon name="plus" :size="15" />
              <span>Add Experience Category</span>
            </button>
          </div>

          <div class="cat-rows">
            <div v-for="(cat, idx) in categories.experiences" :key="`exp-${idx}`" class="cat-row cat-row--exp">
              <label class="field-box">
                <span class="field-label">Slug</span>
                <input v-model="cat.slug" type="text" class="field-input" dir="ltr" />
              </label>
              <label class="field-box">
                <span class="field-label">English</span>
                <input v-model="cat.labels.en" type="text" class="field-input" />
              </label>
              <label class="field-box">
                <span class="field-label">French</span>
                <input v-model="cat.labels.fr" type="text" class="field-input" />
              </label>
              <label class="field-box">
                <span class="field-label">Arabic</span>
                <input v-model="cat.labels.ar" type="text" class="field-input" dir="rtl" />
              </label>
              <label class="cat-motor-check">
                <input v-model="cat.isMotorized" type="checkbox" />
                <span>Motorized</span>
              </label>
              <button
                type="button"
                class="cat-remove-btn"
                :disabled="categories.experiences.length <= 1"
                aria-label="Remove experience category"
                @click="removeCategory('experiences', idx)"
              >
                <AdminIcon name="trash" :size="15" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. SEO, AEO & GEO Center -->
      <section v-if="activeTab === 'seo'" class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">SEO, AEO &amp; GEO Center</h2>
            <p class="card-sub">Structured LocalBusiness defaults (`data/seoConfig.json`) &amp; instant AI discovery regeneration.</p>
          </div>
        </div>

        <div class="field-grid">
          <label class="field-box">
            <span class="field-label">Default Title Suffix</span>
            <input v-model="seo.titleSuffix" type="text" class="field-input" placeholder="- Agadir Berber Experience" />
          </label>

          <label class="field-box">
            <span class="field-label">Schema Price Range</span>
            <input v-model="seo.priceRange" type="text" class="field-input" dir="ltr" placeholder="250 MAD - 600 MAD" />
          </label>

          <label class="field-box">
            <span class="field-label">Opening Hours (Schema.org)</span>
            <input v-model="seo.openingHours" type="text" class="field-input" dir="ltr" placeholder="Mo-Su 08:00-20:00" />
          </label>

          <label class="field-box">
            <span class="field-label">Default OG Image URL</span>
            <input v-model="seo.defaultOgImage" type="text" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Geo Latitude</span>
            <input v-model.number="seo.geo.latitude" type="number" step="0.000001" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Geo Longitude</span>
            <input v-model.number="seo.geo.longitude" type="number" step="0.000001" class="field-input" dir="ltr" />
          </label>
        </div>

        <div class="llms-box">
          <div>
            <h3 class="llms-title">AI Search Index (`llms.txt` &amp; `llms-full.txt`)</h3>
            <p class="llms-sub">
              Rebuilds both AI discovery files from all currently published non-noindex experiences, live MAD/EUR/USD rates, and blog guides in 1 atomic commit.
            </p>
            <p v-if="llmsStatus" class="llms-status">{{ llmsStatus }}</p>
          </div>
          <button
            type="button"
            class="primary-btn"
            :disabled="regeneratingLlms || isOffline"
            @click="regenerateLlms"
          >
            <AdminIcon :name="regeneratingLlms ? 'refresh' : 'rocket'" :size="16" />
            <span>{{ regeneratingLlms ? 'Regenerating…' : 'Regenerate llms.txt & llms-full.txt' }}</span>
          </button>
        </div>
      </section>

      <!-- 5. Site Banner & System Health -->
      <template v-if="activeTab === 'banner'">
        <section class="settings-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Sitewide Announcement Bar</h2>
              <p class="card-sub">Optional dismissible glassmorphic bar rendered subtly beneath the public navbar (`data/seoConfig.json`).</p>
            </div>
            <label class="banner-enable-pill">
              <input v-model="seo.announcementBanner.enabled" type="checkbox" />
              <span>{{ seo.announcementBanner.enabled ? 'Enabled Live' : 'Disabled' }}</span>
            </label>
          </div>

          <div class="field-grid">
            <label class="field-box field-box--full">
              <span class="field-label">Banner Link Path or URL (optional)</span>
              <input v-model="seo.announcementBanner.link" type="text" class="field-input" dir="ltr" placeholder="/services" />
            </label>

            <label class="field-box field-box--full">
              <span class="field-label">English Message</span>
              <input v-model="seo.announcementBanner.messages.en" type="text" class="field-input" />
            </label>

            <label class="field-box field-box--full">
              <span class="field-label">French Message</span>
              <input v-model="seo.announcementBanner.messages.fr" type="text" class="field-input" />
            </label>

            <label class="field-box field-box--full">
              <span class="field-label">Arabic Message</span>
              <input v-model="seo.announcementBanner.messages.ar" type="text" class="field-input" dir="rtl" />
            </label>
          </div>
        </section>

        <section class="settings-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">System Health &amp; Cloud Sync</h2>
              <p class="card-sub">Live diagnostic view of storage backend, zero-cost WebP media, and session protection.</p>
            </div>
            <button type="button" class="secondary-btn" :disabled="healthLoading" @click="fetchHealth">
              <AdminIcon name="refresh" :size="16" />
              <span>{{ healthLoading ? 'Checking…' : 'Refresh Health' }}</span>
            </button>
          </div>

          <div v-if="health" class="health-grid">
            <div class="health-tile">
              <span class="tile-label">Storage Adapter</span>
              <strong class="tile-value">
                <span class="dot" :class="health.storage.reachable ? 'dot--ok' : 'dot--warn'" aria-hidden="true"></span>
                {{ health.storage.mode === 'github' ? 'GitHub Cloud API' : 'Local Filesystem' }}
              </strong>
              <span class="tile-meta" dir="ltr">
                {{ health.storage.repo ? `${health.storage.repo} · ` : '' }}branch: {{ health.storage.branch }}
              </span>
            </div>

            <div class="health-tile">
              <span class="tile-label">Media Engine</span>
              <strong class="tile-value">
                <span class="dot" :class="health.media?.configured ? 'dot--ok' : 'dot--warn'" aria-hidden="true"></span>
                {{ health.media?.label || 'Local Media' }}
              </strong>
              <span class="tile-meta" dir="ltr">
                {{
                  health.media?.cloudName
                    ? `${health.media.cloudName} · f_auto,q_auto`
                    : 'public/images/{blog,experiences,shop} · 4 MiB WebP · R2-ready'
                }}
              </span>
            </div>

            <div class="health-tile">
              <span class="tile-label">Auth &amp; Sessions</span>
              <strong class="tile-value">
                <span class="dot" :class="health.auth.sessionSecretExplicit ? 'dot--ok' : 'dot--warn'" aria-hidden="true"></span>
                HMAC-SHA256 + Rate Limit
              </strong>
              <span class="tile-meta">
                {{
                  health.auth.sessionSecretExplicit
                    ? 'Persistent session secret configured'
                    : 'Ephemeral secret active (configure session secret in Vercel)'
                }}
              </span>
            </div>

            <div class="health-tile">
              <span class="tile-label">Last Commit</span>
              <strong class="tile-value" dir="ltr">
                {{ health.storage.lastCommit?.shortSha ? `#${health.storage.lastCommit.shortSha}` : 'Unavailable' }}
              </strong>
              <span class="tile-meta" :title="health.storage.lastCommit?.message">
                {{ health.storage.lastCommit?.message || health.storage.warning || 'No git commit metadata' }}
              </span>
              <a
                v-if="health.storage.lastCommit?.url"
                :href="health.storage.lastCommit.url"
                target="_blank"
                rel="noopener"
                class="commit-link"
              >
                View commit on GitHub ↗
              </a>
            </div>
          </div>
        </section>
      </template>

      <!-- Unified Save / Atomic Publish Bar -->
      <div class="settings-actions-bar">
        <input
          v-model="commitNote"
          type="text"
          class="field-input commit-note-input"
          dir="auto"
          placeholder="Optional commit note (e.g. Update summer pickup zones & banner)"
        />
        <div class="action-buttons">
          <button
            type="button"
            class="secondary-btn"
            :disabled="saving || isOffline"
            @click="saveSettings(false)"
          >
            <AdminIcon name="save" :size="16" />
            <span>{{ saving ? 'Saving…' : 'Save Draft' }}</span>
          </button>
          <button
            type="button"
            class="primary-btn"
            :disabled="saving || isOffline"
            @click="saveSettings(true)"
          >
            <AdminIcon name="rocket" :size="16" />
            <span>{{ saving ? 'Publishing…' : 'Publish All Settings Live' }}</span>
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { useOnlineStatus } from '~/composables/useSafeAsync'
import type { CategoriesConfigData } from '~/composables/useCategories'
import type { AdminIconName } from '~/components/admin/AdminIcon.vue'

type SettingsTabId = 'business' | 'currency' | 'categories' | 'seo' | 'banner'

const SETTINGS_TABS: readonly { id: SettingsTabId; label: string; icon: AdminIconName }[] = [
  { id: 'business', label: 'Business & Contact', icon: 'globe' },
  { id: 'currency', label: 'Currency & Discounts', icon: 'tag' },
  { id: 'categories', label: 'Categories', icon: 'layers' },
  { id: 'seo', label: 'SEO / AEO / GEO', icon: 'sparkles' },
  { id: 'banner', label: 'Banner & Health', icon: 'server' },
]

interface HealthPayload {
  storage: {
    mode: 'local' | 'github'
    requestedMode: string
    reachable: boolean
    repo?: string
    branch: string
    lastCommit?: {
      sha: string
      shortSha: string
      message: string
      author: string
      date: string
      url?: string
    }
    warning?: string
  }
  media?: {
    mode: 'github' | 'local' | 'cloudinary'
    label: string
    configured: boolean
    cloudinaryConfigured: boolean
    cloudName?: string
  }
  auth: {
    passwordConfigured: boolean
    sessionSecretExplicit: boolean
  }
}

interface CurrencyShape {
  baseCurrency: 'MAD'
  defaultDisplay: 'MAD' | 'EUR' | 'USD'
  rates: { MAD: number; EUR: number; USD: number }
  symbols: { MAD: string; EUR: string; USD: string }
  groupDiscountMad?: number
  groupMinSize?: number
}

interface SiteShape {
  brandName?: string
  phone?: string
  address?: string
  whatsappGreeting?: string
  pickupAreas?: string[]
  whatsapp: { number: string }
  email: { primary: string; alternate: string }
  social: {
    instagram: string
    facebook: string
    youtube: string
    tiktok?: string
    tripadvisor?: string
  }
  map: { url: string; embedUrl: string }
  website: string
}

interface SeoShape {
  titleSuffix: string
  defaultOgImage: string
  priceRange: string
  openingHours: string
  geo: { latitude: number; longitude: number }
  announcementBanner: {
    enabled: boolean
    link: string
    messages: { en: string; fr: string; ar: string }
  }
}

const { isOffline } = useOnlineStatus()
const { setCategoriesConfig } = useCategories()

const activeTab = ref<SettingsTabId>('business')
const health = ref<HealthPayload | null>(null)
const healthLoading = ref(false)
const settingsLoading = ref(true)
const saving = ref(false)
const regeneratingLlms = ref(false)
const llmsStatus = ref<string | null>(null)
const errorMessage = ref<string | null>(null)
const successBanner = ref<{ title: string; message: string } | null>(null)

const currency = ref<CurrencyShape | null>(null)
const site = ref<SiteShape | null>(null)
const categories = ref<CategoriesConfigData | null>(null)
const seo = ref<SeoShape | null>(null)
const shas = ref<Record<string, string | undefined>>({})
const commitNote = ref('')

const pickupAreasInput = computed({
  get() {
    return Array.isArray(site.value?.pickupAreas) ? site.value.pickupAreas.join(', ') : ''
  },
  set(val: string) {
    if (!site.value) return
    site.value.pickupAreas = val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  },
})

function addCategory(section: 'blog' | 'experiences'): void {
  if (!categories.value) return
  if (section === 'experiences') {
    categories.value.experiences.push({
      slug: `new-exp-${categories.value.experiences.length + 1}`,
      labels: { en: 'New Experience', fr: 'Nouvelle Catégorie', ar: 'تصنيف جديد' },
      isMotorized: false,
    })
  } else {
    categories.value.blog.push({
      slug: `new-cat-${categories.value.blog.length + 1}`,
      labels: { en: 'New Category', fr: 'Nouvelle Catégorie', ar: 'تصنيف جديد' },
    })
  }
}

function removeCategory(section: 'blog' | 'experiences', idx: number): void {
  if (!categories.value) return
  const list = categories.value[section]
  if (list.length <= 1) return
  list.splice(idx, 1)
}

async function fetchHealth(): Promise<void> {
  healthLoading.value = true
  try {
    const res = await $fetch<{ success: boolean; data?: HealthPayload }>('/api/admin/health')
    if (res?.data) health.value = res.data
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Unable to fetch system health.'
  } finally {
    healthLoading.value = false
  }
}

async function fetchSettings(): Promise<void> {
  settingsLoading.value = true
  try {
    const res = await $fetch<{
      success: boolean
      data?: {
        currencyConfig: CurrencyShape
        siteConfig: SiteShape
        categoriesConfig: CategoriesConfigData
        seoConfig: SeoShape
        shas?: Record<string, string | undefined>
      }
    }>('/api/admin/settings')
    if (res?.data) {
      currency.value = {
        groupDiscountMad: 50,
        groupMinSize: 5,
        ...res.data.currencyConfig,
      }
      site.value = {
        brandName: 'Agadir Berber Experience',
        phone: res.data.siteConfig.whatsapp?.number || '+212615884469',
        address: 'Kasbat Souss, Bensergaw, Agadir 80000, Morocco',
        whatsappGreeting: 'Hello! I would like to book an Agadir experience.',
        pickupAreas: ['Agadir', 'Anza', 'Tamraght', 'Taghazout'],
        ...res.data.siteConfig,
        social: {
          instagram: res.data.siteConfig.social?.instagram || '',
          facebook: res.data.siteConfig.social?.facebook || '',
          youtube: res.data.siteConfig.social?.youtube || '',
          tiktok: res.data.siteConfig.social?.tiktok || '',
          tripadvisor: res.data.siteConfig.social?.tripadvisor || '',
        },
      }
      categories.value = res.data.categoriesConfig
      if (res.data.categoriesConfig) setCategoriesConfig(res.data.categoriesConfig)
      seo.value = {
        titleSuffix: '- Agadir Berber Experience',
        defaultOgImage: '',
        priceRange: '250 MAD - 600 MAD',
        openingHours: 'Mo-Su 08:00-20:00',
        geo: { latitude: 30.3878232, longitude: -9.5687388 },
        ...res.data.seoConfig,
        announcementBanner: {
          enabled: false,
          link: '/services',
          messages: { en: '', fr: '', ar: '' },
          ...(res.data.seoConfig?.announcementBanner ?? {}),
        },
      }
      shas.value = res.data.shas ?? {}
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Unable to load settings.'
  } finally {
    settingsLoading.value = false
  }
}

async function loadAll(): Promise<void> {
  errorMessage.value = null
  await Promise.all([fetchHealth(), fetchSettings()])
}

async function saveSettings(publishNow: boolean): Promise<void> {
  if (!currency.value || !site.value || !categories.value || !seo.value || saving.value) return
  saving.value = true
  errorMessage.value = null
  successBanner.value = null
  try {
    const res = await $fetch<{
      success: boolean
      data?: {
        published?: boolean
        commit?: { shortSha?: string; commitUrl?: string }
        shas?: Record<string, string | undefined>
      }
      error?: { message?: string }
    }>('/api/admin/settings', {
      method: 'POST',
      body: {
        currencyConfig: currency.value,
        siteConfig: site.value,
        categoriesConfig: categories.value,
        seoConfig: seo.value,
        shas: shas.value,
        publishNow,
        commitNote: commitNote.value,
      },
    })
    if (res?.data?.shas) shas.value = res.data.shas
    setCategoriesConfig(categories.value)
    commitNote.value = ''
    if (publishNow && res?.data?.commit?.shortSha) {
      successBanner.value = {
        title: `Published all settings atomically (#${res.data.commit.shortSha})`,
        message: res.data.commit.commitUrl
          ? `Live commit pushed: ${res.data.commit.commitUrl}`
          : 'Business, currency, categories & SEO configs committed cleanly.',
      }
      await fetchHealth()
    } else {
      successBanner.value = {
        title: 'Settings saved',
        message: 'Business, currency, categories, and SEO configurations saved cleanly.',
      }
    }
  } catch (err: unknown) {
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    errorMessage.value = wrapped?.data?.error?.message || wrapped?.message || 'Save failed.'
  } finally {
    saving.value = false
  }
}

async function regenerateLlms(): Promise<void> {
  if (regeneratingLlms.value) return
  regeneratingLlms.value = true
  errorMessage.value = null
  llmsStatus.value = null
  try {
    const res = await $fetch<{
      success: boolean
      data?: {
        llmsBytes: number
        llmsFullBytes: number
        commit?: { shortSha?: string }
      }
      error?: { message?: string }
    }>('/api/admin/regenerate-llms', { method: 'POST' })
    if (!res?.success || !res.data) {
      throw new Error(res?.error?.message || 'Failed to regenerate llms.txt')
    }
    llmsStatus.value = `Updated llms.txt (${res.data.llmsBytes} B) & llms-full.txt (${res.data.llmsFullBytes} B) — #${res.data.commit?.shortSha ?? 'ok'}`
    await fetchHealth()
  } catch (err: unknown) {
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    errorMessage.value =
      wrapped?.data?.error?.message || wrapped?.message || 'Failed to regenerate AI index files.'
  } finally {
    regeneratingLlms.value = false
  }
}

onMounted(() => {
  void loadAll()
})
</script>

<style scoped>
.settings-hub {
  max-width: 1180px;
  width: 100%;
  margin: 0 auto;
  padding: 1rem 1.25rem 2.75rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.settings-tabs {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 0.35rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(10, 14, 26, 0.6);
}

.settings-tabs::-webkit-scrollbar {
  display: none;
}

.settings-tab-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 1rem;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.84rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.settings-tab-btn--active {
  border-color: rgba(201, 168, 124, 0.55);
  background: rgba(201, 168, 124, 0.16);
  color: var(--accent);
}

.settings-card {
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02)),
    rgba(10, 14, 26, 0.56);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.card-title {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.15rem;
  color: var(--text-primary);
}

.card-sub {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.field-box {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.field-box--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--glass-border);
  background: rgba(0, 0, 0, 0.28);
  color: var(--text-primary);
  font-size: 0.88rem;
}

.field-input:focus {
  outline: none;
  border-color: var(--accent);
}

.field-input--locked {
  opacity: 0.7;
  cursor: not-allowed;
}

.cat-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.cat-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.cat-group-head h3 {
  margin: 0;
  font-size: 0.96rem;
  color: var(--accent);
}

.cat-rows {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.cat-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr)) 44px;
  gap: 0.6rem;
  align-items: end;
  padding: 0.7rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.2);
}

.cat-row--exp {
  grid-template-columns: repeat(4, minmax(0, 1fr)) auto 44px;
}

.cat-motor-check {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--text-secondary);
  white-space: nowrap;
}

.cat-remove-btn {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  border: 1px solid rgba(251, 113, 133, 0.4);
  background: rgba(251, 113, 133, 0.14);
  color: #fecaca;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.cat-remove-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.llms-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 1rem;
  border-radius: 14px;
  border: 1px solid rgba(201, 168, 124, 0.38);
  background: rgba(201, 168, 124, 0.08);
}

.llms-title {
  margin: 0;
  font-size: 0.95rem;
  color: var(--accent);
}

.llms-sub {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--text-secondary);
  max-width: 640px;
}

.llms-status {
  margin: 0.45rem 0 0;
  font-size: 0.8rem;
  color: #a7f3d0;
  font-weight: 600;
}

.banner-enable-pill {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(201, 168, 124, 0.45);
  background: rgba(201, 168, 124, 0.12);
  color: var(--accent);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.health-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.8rem;
}

.health-tile {
  padding: 0.9rem;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.24);
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.tile-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--text-secondary);
}

.tile-value {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.92rem;
  color: var(--text-primary);
}

.tile-meta {
  font-size: 0.75rem;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.commit-link {
  margin-top: 0.15rem;
  font-size: 0.75rem;
  color: var(--accent);
  text-decoration: none;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dot--ok {
  background: #34d399;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
}

.dot--warn {
  background: #fbbf24;
  box-shadow: 0 0 8px rgba(251, 191, 36, 0.85);
}

.settings-actions-bar {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
  padding: 1rem 1.25rem;
  border-radius: 16px;
  border: 1px solid rgba(201, 168, 124, 0.25);
  background: rgba(10, 14, 26, 0.72);
}

.commit-note-input {
  flex: 1 1 280px;
}

.action-buttons {
  display: flex;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.secondary-btn,
.primary-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.55rem 1.15rem;
  border-radius: 60px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.secondary-btn {
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-primary);
}

.primary-btn {
  border: none;
  background: linear-gradient(135deg, #e8c88a, #c9a87c);
  color: #0a0e1a;
}

.secondary-btn:disabled,
.primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.settings-loading {
  padding: 2rem;
  text-align: center;
  color: var(--text-secondary);
}

@media (max-width: 1024px) {
  .health-grid,
  .cat-row,
  .cat-row--exp {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .settings-hub {
    padding: 0.85rem 0.85rem 2rem;
  }
  .health-grid,
  .field-grid,
  .cat-row,
  .cat-row--exp {
    grid-template-columns: minmax(0, 1fr);
  }
  .action-buttons,
  .action-buttons > button {
    width: 100%;
  }
}
</style>

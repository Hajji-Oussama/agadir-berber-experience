<template>
  <section class="settings-hub" aria-label="Site settings and system health">
    <UiStatusBanner
      v-if="isOffline"
      tone="warning"
      title="Offline mode detected"
      message="Settings and health checks require network connectivity. Local editing remains disabled while offline."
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

    <!-- System Health Card -->
    <div class="settings-card">
      <div class="card-head">
        <div>
          <h2 class="card-title">System Health &amp; Cloud Sync</h2>
          <p class="card-sub">Live diagnostic view of storage backend, CDN media signing, and session protection.</p>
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
            <span
              class="dot"
              :class="health.storage.reachable ? 'dot--ok' : 'dot--warn'"
              aria-hidden="true"
            ></span>
            {{ health.storage.mode === 'github' ? 'GitHub Cloud API' : 'Local Filesystem' }}
          </strong>
          <span class="tile-meta" dir="ltr">
            {{ health.storage.repo ? `${health.storage.repo} · ` : '' }}branch: {{ health.storage.branch }}
          </span>
        </div>

        <div class="health-tile">
          <span class="tile-label">Media Engine</span>
          <strong class="tile-value">
            <span
              class="dot"
              :class="health.media?.configured ? 'dot--ok' : 'dot--warn'"
              aria-hidden="true"
            ></span>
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
            <span
              class="dot"
              :class="health.auth.sessionSecretExplicit ? 'dot--ok' : 'dot--warn'"
              aria-hidden="true"
            ></span>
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
    </div>

    <!-- Settings Editors -->
    <div v-if="settingsLoading" class="settings-loading admin-card">Loading settings…</div>

    <div v-else-if="currency && site" class="settings-columns">
      <section class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Currency Conversion</h2>
            <p class="card-sub">Single source of truth (`data/currencyConfig.json`) driving `:price`, Hero &amp; Booking cards.</p>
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
        </div>
      </section>

      <section class="settings-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Contact, Social &amp; Maps</h2>
            <p class="card-sub">Business channels (`data/siteConfig.json`) used across WhatsApp CTAs, Footer &amp; Map embeds.</p>
          </div>
        </div>

        <div class="field-grid">
          <label class="field-box">
            <span class="field-label">WhatsApp Number</span>
            <input v-model="site.whatsapp.number" type="text" class="field-input" dir="ltr" placeholder="+212615884469" />
          </label>

          <label class="field-box">
            <span class="field-label">Primary Email</span>
            <input v-model="site.email.primary" type="email" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Alternate Email</span>
            <input v-model="site.email.alternate" type="email" class="field-input" dir="ltr" />
          </label>

          <label class="field-box">
            <span class="field-label">Website URL</span>
            <input v-model="site.website" type="url" class="field-input" dir="ltr" />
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
            <span class="field-label">Google Maps Share URL</span>
            <input v-model="site.map.url" type="url" class="field-input" dir="ltr" />
          </label>

          <label class="field-box field-box--full">
            <span class="field-label">Google Maps Embed URL</span>
            <input v-model="site.map.embedUrl" type="url" class="field-input" dir="ltr" />
          </label>
        </div>
      </section>
    </div>

    <div v-if="currency && site" class="settings-actions-bar">
      <input
        v-model="commitNote"
        type="text"
        class="field-input commit-note-input"
        dir="auto"
        placeholder="Optional commit note (e.g. Update summer EUR exchange rate)"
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
          <span>{{ saving ? 'Publishing…' : 'Publish Settings Live' }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useOnlineStatus } from '~/composables/useSafeAsync'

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
    maxUploadBytes?: number
    r2Ready?: boolean
  }
  cloudinary: {
    configured: boolean
    mode: 'github' | 'cloudinary' | 'local'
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
}

interface SiteShape {
  whatsapp: { number: string }
  email: { primary: string; alternate: string }
  social: { instagram: string; facebook: string; youtube: string }
  map: { url: string; embedUrl: string }
  website: string
}

const { isOffline } = useOnlineStatus()

const health = ref<HealthPayload | null>(null)
const healthLoading = ref(false)
const settingsLoading = ref(true)
const saving = ref(false)
const errorMessage = ref<string | null>(null)
const successBanner = ref<{ title: string; message: string } | null>(null)

const currency = ref<CurrencyShape | null>(null)
const site = ref<SiteShape | null>(null)
const shas = ref<{ currencyConfig?: string; siteConfig?: string }>({})
const commitNote = ref('')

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
        shas?: { currencyConfig?: string; siteConfig?: string }
      }
    }>('/api/admin/settings')
    if (res?.data) {
      currency.value = res.data.currencyConfig
      site.value = res.data.siteConfig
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
  if (!currency.value || !site.value || saving.value) return
  saving.value = true
  errorMessage.value = null
  successBanner.value = null
  try {
    const res = await $fetch<{
      success: boolean
      data?: {
        published?: boolean
        commitHash?: string
        commitUrl?: string
        shas?: { currencyConfig?: string; siteConfig?: string }
      }
      error?: { message?: string }
    }>('/api/admin/settings', {
      method: 'POST',
      body: {
        currencyConfig: currency.value,
        siteConfig: site.value,
        shas: shas.value,
        publishNow,
        commitNote: commitNote.value,
      },
    })
    if (res?.data?.shas) shas.value = res.data.shas
    commitNote.value = ''
    if (publishNow && res?.data?.commitHash) {
      successBanner.value = {
        title: `Published settings atomically (#${res.data.commitHash})`,
        message: res.data.commitUrl
          ? `Live commit pushed: ${res.data.commitUrl}`
          : 'Currency & site configs committed cleanly.',
      }
      await fetchHealth()
    } else {
      successBanner.value = {
        title: 'Settings saved',
        message: 'Currency and business configuration saved cleanly.',
      }
    }
  } catch (err: unknown) {
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    errorMessage.value = wrapped?.data?.error?.message || wrapped?.message || 'Save failed.'
  } finally {
    saving.value = false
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

.settings-columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.15rem;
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
  .health-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .settings-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .settings-hub {
    padding: 0.85rem 0.85rem 2rem;
  }
  .health-grid,
  .field-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .action-buttons,
  .action-buttons > button {
    width: 100%;
  }
}
</style>

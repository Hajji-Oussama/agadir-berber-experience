<template>
  <section class="price-mgr" aria-label="Quick Experience Price Manager">
    <div class="price-mgr-head">
      <div>
        <h3 class="price-mgr-title">Quick Price Manager</h3>
        <p class="price-mgr-sub">
          Update MAD prices across EN / FR / AR simultaneously (1 EUR = 1 USD = 10 MAD) and publish in one atomic commit.
        </p>
      </div>
      <button
        type="button"
        class="price-mgr-publish"
        :disabled="!hasChanges || publishing || previewing"
        @click="requestPreview"
      >
        <AdminIcon name="rocket" :size="15" />
        <span>
          {{
            previewing
              ? 'Scanning…'
              : publishing
                ? 'Syncing…'
                : `Review & Sync (${changedCount || 0})`
          }}
        </span>
      </button>
    </div>

    <div class="price-mgr-grid">
      <div v-for="row in rows" :key="row.slug" class="price-row">
        <div class="price-row-info">
          <strong class="price-row-title">{{ row.title }}</strong>
          <span class="price-row-slug" dir="ltr">{{ row.slug }}</span>
        </div>
        <div class="price-row-controls">
          <label class="price-input-wrap">
            <input
              v-model.number="draftPrices[row.slug]"
              type="number"
              min="50"
              step="10"
              class="price-input"
              dir="ltr"
              :aria-label="`MAD price for ${row.title}`"
            />
            <span class="price-unit">MAD</span>
          </label>
          <span class="price-preview" dir="ltr">
            ≈ €{{ Math.round((draftPrices[row.slug] || 0) * 0.1) }} / ${{ Math.round((draftPrices[row.slug] || 0) * 0.1) }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="previewData" class="price-preview-modal" role="region" aria-label="Price sync preview">
      <div class="price-preview-head">
        <strong>Atomic Sync Preview</strong>
        <span>{{ previewData.summaryMessage }}</span>
      </div>
      <ul v-if="previewData.diffs.length > 0" class="price-diff-list">
        <li v-for="d in previewData.diffs" :key="d.path">
          <code dir="ltr">{{ d.path }}</code>
          <span>— {{ d.details.join(', ') }}</span>
        </li>
      </ul>
      <div class="price-preview-actions">
        <button type="button" class="price-cancel-btn" :disabled="publishing" @click="previewData = null">
          Cancel
        </button>
        <button
          type="button"
          class="price-mgr-publish"
          :disabled="publishing || previewData.totalFiles === 0"
          @click="confirmAtomicPublish"
        >
          <AdminIcon name="rocket" :size="15" />
          <span>{{ publishing ? 'Committing…' : `Commit ${previewData.totalFiles} Files Atomically` }}</span>
        </button>
      </div>
    </div>

    <p v-if="statusMessage" class="price-mgr-status" :class="{ 'price-mgr-status--err': isError }" role="status">
      {{ statusMessage }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { ExperienceCatalogItem } from '~/composables/admin/experienceCatalog'

const props = defineProps<{
  items: ExperienceCatalogItem[]
}>()

const emit = defineEmits<{
  (e: 'published'): void
}>()

interface PreviewDiffItem {
  path: string
  kind: 'experience' | 'blog'
  locale: string
  slug: string
  details: string[]
}

interface SyncPreviewData {
  experienceFileCount: number
  blogFileCount: number
  blogCardsUpdatedCount: number
  totalFiles: number
  diffs: PreviewDiffItem[]
  summaryMessage: string
}

const draftPrices = reactive<Record<string, number>>({})
const previewing = ref(false)
const publishing = ref(false)
const previewData = ref<SyncPreviewData | null>(null)
const statusMessage = ref<string | null>(null)
const isError = ref(false)

watch(
  () => props.items,
  (list) => {
    for (const item of list) {
      if (item.price != null) {
        draftPrices[item.slug] = item.price
      }
    }
  },
  { immediate: true }
)

const rows = computed(() =>
  props.items.map((item) => ({
    slug: item.slug,
    title: item.title,
    originalPrice: item.price ?? 0,
  }))
)

const changedRows = computed(() =>
  rows.value.filter(
    (r) =>
      Number.isFinite(draftPrices[r.slug]) &&
      draftPrices[r.slug] > 0 &&
      draftPrices[r.slug] !== r.originalPrice
  )
)

const changedCount = computed(() => changedRows.value.length)
const hasChanges = computed(() => changedCount.value > 0)

async function requestPreview(): Promise<void> {
  if (!hasChanges.value || previewing.value) return
  previewing.value = true
  statusMessage.value = null
  isError.value = false
  previewData.value = null

  try {
    const updates = changedRows.value.map((r) => ({
      slug: r.slug,
      price: Math.round(draftPrices[r.slug]),
    }))
    const res = await $fetch<{
      success: boolean
      data?: SyncPreviewData
      error?: { message?: string }
    }>('/api/admin/sync-prices', {
      method: 'POST',
      body: { updates, preview: true },
    })
    if (!res?.success || !res.data) {
      throw new Error(res?.error?.message || 'Failed to compute price sync preview.')
    }
    previewData.value = res.data
  } catch (err: unknown) {
    isError.value = true
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    statusMessage.value = wrapped?.data?.error?.message || wrapped?.message || 'Preview failed.'
  } finally {
    previewing.value = false
  }
}

async function confirmAtomicPublish(): Promise<void> {
  if (!hasChanges.value || publishing.value) return
  publishing.value = true
  statusMessage.value = null
  isError.value = false

  try {
    const updates = changedRows.value.map((r) => ({
      slug: r.slug,
      price: Math.round(draftPrices[r.slug]),
    }))
    const res = await $fetch<{
      success: boolean
      data?: {
        totalFiles: number
        experienceFileCount: number
        blogCardsUpdatedCount: number
        commit?: { shortSha?: string }
      }
      error?: { message?: string }
    }>('/api/admin/sync-prices', {
      method: 'POST',
      body: { updates, preview: false },
    })
    if (!res?.success || !res.data) {
      throw new Error(res?.error?.message || 'Atomic price sync failed.')
    }
    previewData.value = null
    statusMessage.value = `Synced ${res.data.experienceFileCount} experience files + ${res.data.blogCardsUpdatedCount} blog cards atomically (#${res.data.commit?.shortSha ?? 'ok'}).`
    emit('published')
  } catch (err: unknown) {
    isError.value = true
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    statusMessage.value = wrapped?.data?.error?.message || wrapped?.message || 'Price sync failed.'
  } finally {
    publishing.value = false
  }
}
</script>

<style scoped>
.price-mgr {
  border-radius: 18px;
  border: 1px solid rgba(201, 168, 124, 0.25);
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02)),
    rgba(10, 14, 26, 0.55);
  padding: 1.1rem 1.25rem;
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.price-mgr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.price-mgr-title {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.05rem;
  color: var(--accent);
}

.price-mgr-sub {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.price-mgr-publish {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 1.15rem;
  border-radius: 60px;
  border: none;
  background: linear-gradient(135deg, #e8c88a, #c9a87c);
  color: #0a0e1a;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.price-mgr-publish:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.price-mgr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.65rem;
}

.price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.65rem 0.85rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.25);
}

.price-row-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.price-row-title {
  font-size: 0.84rem;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price-row-slug {
  font-size: 0.7rem;
  color: var(--text-secondary);
  font-family: ui-monospace, Consolas, monospace;
}

.price-row-controls {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
  flex-shrink: 0;
}

.price-input-wrap {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.price-input {
  width: 74px;
  min-height: 44px;
  padding: 0.3rem 0.5rem;
  border-radius: 8px;
  border: 1px solid var(--glass-border);
  background: rgba(0, 0, 0, 0.35);
  color: var(--text-primary);
  font-size: 0.86rem;
  font-weight: 700;
  text-align: right;
}

.price-unit {
  font-size: 0.74rem;
  color: var(--accent);
  font-weight: 700;
}

.price-preview {
  font-size: 0.7rem;
  color: var(--text-secondary);
}

.price-mgr-status {
  margin: 0;
  font-size: 0.8rem;
  color: #a7f3d0;
}

.price-mgr-status--err {
  color: #fca5a5;
}

.price-preview-modal {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  border: 1px solid rgba(201, 168, 124, 0.45);
  background: rgba(201, 168, 124, 0.08);
}

.price-preview-head {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.82rem;
  color: var(--text-primary);
}

.price-preview-head strong {
  color: var(--accent);
}

.price-diff-list {
  margin: 0;
  padding-inline-start: 1.1rem;
  max-height: 170px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.price-diff-list code {
  color: var(--text-primary);
}

.price-preview-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.price-cancel-btn {
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 60px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  font-size: 0.82rem;
  cursor: pointer;
}
</style>

<template>
  <article
    class="experience-admin-card"
    :aria-labelledby="`exp-title-${exp.slug}`"
  >
    <div class="exp-cover">
      <img
        v-if="exp.image"
        :src="exp.image"
        :alt="exp.title"
        class="exp-thumb"
        loading="lazy"
        width="400"
        height="250"
      />
      <span v-else class="exp-thumb exp-thumb--empty" aria-hidden="true">
        <AdminIcon name="compass" :size="40" />
      </span>

      <span v-if="categoryLabelText" class="exp-cat-pill">
        {{ categoryLabelText }}
      </span>

      <span v-if="exp.price != null" class="exp-price-badge">
        <span>{{ exp.price }} MAD</span>
        <span v-if="exp.priceEur != null" class="exp-price-eur">· €{{ exp.priceEur }}</span>
      </span>

      <div class="exp-cover-overlay">
        <button
          type="button"
          class="exp-overlay-btn"
          :disabled="swapping"
          :aria-label="swapping ? `Updating cover for ${exp.slug}` : `Change cover image for ${exp.slug}`"
          @click="emit('swap', exp, primaryLocale)"
        >
          <AdminIcon :name="swapping ? 'refresh' : 'image'" :size="15" :class="{ 'is-spinning': swapping }" />
          <span>{{ swapping ? 'Saving…' : 'Change Cover' }}</span>
        </button>
      </div>
    </div>

    <div class="exp-body">
      <div class="exp-head-block">
        <h3 :id="`exp-title-${exp.slug}`" class="exp-title" dir="auto">{{ exp.title }}</h3>
        <code class="exp-slug" dir="ltr">/experiences/{{ exp.slug }}</code>
      </div>

      <!-- Clean compact metadata strip: zero empty grid cells -->
      <div class="exp-meta-strip">
        <span v-if="exp.duration" class="exp-meta-chip">
          <AdminIcon name="clock" :size="13" />
          <span dir="auto">{{ exp.duration }}</span>
        </span>
        <span class="exp-meta-chip">
          <AdminIcon name="image" :size="13" />
          <span>{{ exp.galleryCount ?? 0 }} photo{{ (exp.galleryCount ?? 0) === 1 ? '' : 's' }}</span>
        </span>
        <span
          class="exp-meta-chip"
          :class="allSeoReady ? 'exp-meta-chip--ok' : 'exp-meta-chip--warn'"
          :title="`${exp.seoReadyCount ?? 0} of ${exp.availability.length} locales SEO-complete`"
        >
          <AdminIcon :name="allSeoReady ? 'check' : 'alert'" :size="13" />
          <span>SEO {{ exp.seoReadyCount ?? 0 }}/{{ exp.availability.length || 3 }}</span>
        </span>
      </div>

      <!-- Locale readiness & quick jump pills -->
      <div class="exp-locales" role="group" :aria-label="`Edit locales for ${exp.slug}`">
        <button
          v-for="loc in (['en', 'fr', 'ar'] as const)"
          :key="`${exp.slug}-${loc}`"
          type="button"
          class="exp-locale-pill"
          :class="{
            'exp-locale-pill--missing': !exp.locales?.[loc]?.exists,
            [`exp-locale-pill--${loc}`]: exp.locales?.[loc]?.exists,
          }"
          :disabled="!exp.locales?.[loc]?.exists"
          :title="exp.locales?.[loc]?.exists ? `Edit ${loc.toUpperCase()} version` : `${loc.toUpperCase()} file missing`"
          :aria-label="exp.locales?.[loc]?.exists ? `Edit ${exp.slug} in ${loc}` : `${loc} version missing for ${exp.slug}`"
          @click="emit('edit', exp.slug, loc)"
        >
          <span aria-hidden="true">{{ localeFlag(loc) }}</span>
          <span>{{ loc.toUpperCase() }}</span>
          <span aria-hidden="true">{{ exp.locales?.[loc]?.exists ? '✓' : '—' }}</span>
        </button>
      </div>

      <!-- Clean action hierarchy -->
      <div class="exp-actions">
        <button
          type="button"
          class="exp-action exp-action--primary"
          :aria-label="`Edit ${exp.slug} experience`"
          @click="emit('edit', exp.slug, primaryLocale)"
        >
          <AdminIcon name="pencil" :size="15" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          class="exp-action exp-action--icon"
          :aria-label="`View ${exp.slug} live`"
          title="View Live"
          @click="emit('view', exp)"
        >
          <AdminIcon name="external" :size="16" />
        </button>
        <button
          type="button"
          class="exp-action exp-action--icon"
          :aria-label="`Copy live link for ${exp.slug}`"
          title="Copy Link"
          @click="emit('copy', exp)"
        >
          <AdminIcon name="copy" :size="16" />
        </button>
        <button
          type="button"
          class="exp-action exp-action--icon"
          :disabled="swapping"
          :aria-label="`Change cover photo for ${exp.slug}`"
          title="Change Cover"
          @click="emit('swap', exp, primaryLocale)"
        >
          <AdminIcon :name="swapping ? 'refresh' : 'image'" :size="16" :class="{ 'is-spinning': swapping }" />
        </button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { StudioLocale } from '~/composables/admin/useStudio'
import {
  localeFlag,
  primaryExpLocale,
  type ExperienceCatalogItem,
} from '~/composables/admin/experienceCatalog'

const props = withDefaults(
  defineProps<{
    exp: ExperienceCatalogItem
    swapping?: boolean
  }>(),
  { swapping: false }
)

const emit = defineEmits<{
  (e: 'edit', slug: string, locale: StudioLocale): void
  (e: 'view', exp: ExperienceCatalogItem): void
  (e: 'swap', exp: ExperienceCatalogItem, locale: StudioLocale): void
  (e: 'copy', exp: ExperienceCatalogItem): void
}>()

const { getCategoryLabel } = useCategories()
const primaryLocale = computed(() => primaryExpLocale(props.exp))
const categoryLabelText = computed(() =>
  getCategoryLabel('experiences', props.exp.category, 'en')
)
const allSeoReady = computed(
  () =>
    (props.exp.availability?.length ?? 0) > 0 &&
    (props.exp.seoReadyCount ?? 0) >= props.exp.availability.length
)
</script>

<style scoped>
.experience-admin-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 20px;
  border: 1px solid var(--glass-border);
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02)),
    rgba(10, 14, 26, 0.58);
  backdrop-filter: blur(16px) saturate(1.2);
  -webkit-backdrop-filter: blur(16px) saturate(1.2);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.experience-admin-card:hover {
  transform: translateY(-3px);
  border-color: rgba(var(--accent-rgb, 201, 168, 124), 0.45);
}

.exp-cover {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.35);
}

.exp-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.exp-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.exp-cat-pill {
  position: absolute;
  top: 0.7rem;
  inset-inline-start: 0.7rem;
  padding: 0.32rem 0.75rem;
  border-radius: 60px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(10, 14, 26, 0.75);
  backdrop-filter: blur(8px);
  color: var(--text-primary);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.exp-price-badge {
  position: absolute;
  top: 0.7rem;
  inset-inline-end: 0.7rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.8rem;
  border-radius: 60px;
  border: 1px solid rgba(var(--accent-rgb, 201, 168, 124), 0.7);
  background: rgba(10, 14, 26, 0.85);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: var(--accent);
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 0.86rem;
  white-space: nowrap;
  box-shadow: 0 0 18px rgba(var(--accent-rgb, 201, 168, 124), 0.25);
}

.exp-price-eur {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.exp-cover-overlay {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  justify-content: center;
  padding: 0.55rem;
  background: linear-gradient(to top, rgba(5, 8, 16, 0.75), transparent);
  backdrop-filter: blur(4px);
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.experience-admin-card:hover .exp-cover-overlay,
.exp-cover-overlay:focus-within {
  opacity: 1;
  transform: none;
}

.exp-overlay-btn {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  border-radius: 60px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.is-spinning {
  animation: exp-spin 1s linear infinite;
}

@keyframes exp-spin {
  to {
    transform: rotate(360deg);
  }
}

.exp-body {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 1rem 1.1rem 1.1rem;
  flex: 1;
}

.exp-head-block {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.exp-title {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.12rem;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
}

.exp-slug {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.72rem;
  color: var(--accent);
}

.exp-meta-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.exp-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.65rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.exp-meta-chip--ok {
  border-color: rgba(52, 211, 153, 0.4);
  background: rgba(52, 211, 153, 0.12);
  color: #a7f3d0;
}

.exp-meta-chip--warn {
  border-color: rgba(251, 191, 36, 0.4);
  background: rgba(251, 191, 36, 0.12);
  color: #fde68a;
}

.exp-locales {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.exp-locale-pill {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.2rem 0.7rem;
  border-radius: 60px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  cursor: pointer;
}

.exp-locale-pill--en {
  background: rgba(192, 132, 252, 0.16);
  border: 1px solid rgba(192, 132, 252, 0.5);
  color: #ede9fe;
}

.exp-locale-pill--fr {
  background: rgba(96, 165, 250, 0.16);
  border: 1px solid rgba(96, 165, 250, 0.5);
  color: #dbeafe;
}

.exp-locale-pill--ar {
  background: rgba(52, 211, 153, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.5);
  color: #d1fae5;
}

.exp-locale-pill--missing {
  background: transparent;
  border: 1px dashed rgba(255, 255, 255, 0.18);
  color: var(--text-secondary);
  opacity: 0.55;
  cursor: not-allowed;
}

.exp-actions {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: auto;
  padding-top: 0.35rem;
}

.exp-action {
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.5rem 0.75rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
}

.exp-action--primary {
  flex: 1 1 auto;
  background: rgba(var(--accent-rgb, 201, 168, 124), 0.18);
  border-color: rgba(var(--accent-rgb, 201, 168, 124), 0.55);
  color: var(--accent);
  font-weight: 700;
}

.exp-action--icon {
  flex: 0 0 44px;
  padding: 0;
}

.exp-action:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(var(--accent-rgb, 201, 168, 124), 0.5);
}

.exp-action--primary:hover:not(:disabled) {
  background: rgba(var(--accent-rgb, 201, 168, 124), 0.28);
}

.exp-action:disabled {
  opacity: 0.5;
  cursor: wait;
}

.exp-action:focus-visible,
.exp-locale-pill:focus-visible,
.exp-overlay-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .experience-admin-card,
  .exp-cover-overlay,
  .exp-overlay-btn,
  .exp-action,
  .exp-locale-pill,
  .is-spinning {
    animation: none;
    transition: none;
  }
}
</style>

<template>
  <section class="gallery-section section-padding section-anchor" id="gallery">
    <div class="gallery-bg" aria-hidden="true">
      <div class="blob blob-1"></div>
      <div class="blob blob-2"></div>
      <div class="blob blob-3"></div>
    </div>

    <div class="container">
      <div class="section-header" data-aos="fade-up">
        <span class="eyebrow">{{ $t('gallery.eyebrow') }}</span>
        <h2 class="section-title">{{ $t('gallery.title') }}</h2>
        <p class="section-subtitle">{{ $t('gallery.subtitle') }}</p>
      </div>

      <div class="filters" v-if="availableCategories.length > 1" data-aos="fade-up">
        <button
          v-for="cat in availableCategories"
          :key="cat.id"
          :class="['filter-btn', { active: activeFilter === cat.id }]"
          @click="activeFilter = cat.id"
          :aria-label="cat.label"
        >
          <i v-if="cat.icon" :class="cat.icon"></i>
          {{ cat.label }}
        </button>
      </div>

      <div class="gallery-grid" v-if="filteredImages.length">
        <div
          v-for="(img, index) in filteredImages"
          :key="img.id"
          class="gallery-item"
          :class="`gallery-item--${img.size}`"
          data-aos="zoom-in"
          :data-aos-delay="(index % 12) * 80"
          @click="openLightbox(index)"
          role="button"
          :aria-label="img.label"
          tabindex="0"
          @keydown.enter="openLightbox(index)"
        >
          <div class="gallery-card">
            <div class="shimmer" :class="{ 'shimmer--loaded': loadedImages.has(img.id) }"></div>
            <img
              :src="img.url"
              :alt="img.label + ' in Agadir Morocco'"
              loading="lazy"
              decoding="async"
              class="gallery-img"
              width="800"
              height="800"
              @load="onImageLoad(img.id)"
              @error="onImageLoad(img.id)"
            />
            <div class="gallery-overlay">
              <div class="overlay-content">
                <AppIcon name="search-plus" />
                <span>{{ img.label }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="empty-state" data-aos="fade-up">
        <p>{{ $t('gallery.empty') }}</p>
      </div>
    </div>

    <UiMediaLightbox
      v-model:is-open="lightbox.isOpen"
      v-model:current-index="lightbox.currentIndex"
      :items="lightboxItems"
    />
  </section>
</template>

<script setup lang="ts">
import galleryEN from '~/data/gallery/en.json'
import galleryFR from '~/data/gallery/fr.json'
import galleryAR from '~/data/gallery/ar.json'

const { locale } = useI18n()

const activeFilter = ref('all')
const loadedImages = reactive(new Set<number>())

const data = computed(() => locale.value === 'fr' ? galleryFR : locale.value === 'ar' ? galleryAR : galleryEN)

const categories = computed(() => data.value?.categories || [])

const categoryImageCount = computed(() => {
  const counts: Record<string, number> = {}
  const images = data.value?.images || []
  images.forEach((img) => {
    counts[img.category] = (counts[img.category] || 0) + 1
  })
  return counts
})

const availableCategories = computed(() => {
  return categories.value.filter((cat) => {
    if (cat.id === 'all') return true
    return (categoryImageCount.value[cat.id] || 0) > 0
  })
})

const filteredImages = computed(() => {
  const images = data.value?.images || []
  if (activeFilter.value === 'all') return images
  return images.filter((img) => img.category === activeFilter.value)
})

const lightbox = ref({
  isOpen: false,
  currentIndex: 0
})

const lightboxItems = computed(() =>
  filteredImages.value.map((img) => ({
    src: img.urlLg,
    label: img.label,
  }))
)

function onImageLoad(id: number) {
  loadedImages.add(id)
}

function openLightbox(index: number) {
  if (!filteredImages.value.length) return
  lightbox.value.currentIndex = index
  lightbox.value.isOpen = true
}

watch(activeFilter, () => {
  lightbox.value.isOpen = false
})
</script>

<style scoped lang="scss">
.gallery-section {
  position: relative;
  z-index: 1;
  overflow: hidden;
  background: var(--bg-gradient);

  .gallery-bg {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 0;

    .blob {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      opacity: 0.12;

      &.blob-1 {
        width: 400px;
        height: 400px;
        background: #c9a87c;
        top: -5%;
        right: -5%;
        animation: floatBlob 22s ease-in-out infinite;
      }

      &.blob-2 {
        width: 350px;
        height: 350px;
        background: #7fb5d0;
        bottom: 5%;
        left: -5%;
        animation: floatBlob 28s ease-in-out infinite reverse;
      }

      &.blob-3 {
        width: 250px;
        height: 250px;
        background: #d4a373;
        top: 40%;
        left: 40%;
        animation: floatBlob 30s ease-in-out infinite 8s;
      }
    }
  }

  @keyframes floatBlob {
    0%, 100% { transform: translate(0, 0) scale(1); }
    33% { transform: translate(30px, -25px) scale(1.08); }
    66% { transform: translate(-20px, 15px) scale(0.92); }
  }

  .section-header {
    text-align: center;
    max-width: 700px;
    margin: 0 auto 2.5rem;
    position: relative;
    z-index: 1;

    .eyebrow {
      display: inline-block;
      font-size: 0.75rem;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 0.75rem;
    }

    .section-title {
      font-family: var(--font-heading);
      font-size: clamp(2rem, 5vw, 3rem);
      font-weight: 300;
      color: var(--text-primary);
      margin-bottom: 0.75rem;
    }

    .section-subtitle {
      color: var(--text-secondary);
      font-size: clamp(0.95rem, 1.5vw, 1.1rem);
      font-weight: 300;
      line-height: 1.6;
    }
  }

  .filters {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 2.5rem;
    position: relative;
    z-index: 1;

    .filter-btn {
      padding: 0.5rem 1.2rem;
      border-radius: 60px;
      background: rgba(255, 255, 255, 0.04);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: var(--text-secondary);
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-family: inherit;
      letter-spacing: 0.02em;

      i {
        font-size: 0.75rem;
      }

      &:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.2);
        color: var(--text-primary);
      }

      &.active {
        background: var(--accent);
        color: #000;
        border-color: var(--accent);
        box-shadow: 0 4px 20px rgba(201, 168, 124, 0.3);
      }
    }
  }

  .gallery-grid {
    display: grid;
    gap: 0.8rem;
    position: relative;
    z-index: 1;

    grid-template-columns: repeat(2, 1fr);
    grid-auto-rows: 150px;

    @media (min-width: 481px) {
      gap: 1rem;
      grid-auto-rows: 180px;
    }

    @media (min-width: 641px) {
      grid-template-columns: repeat(3, 1fr);
      grid-auto-rows: 200px;
    }

    @media (min-width: 1025px) {
      grid-template-columns: repeat(4, 1fr);
      grid-auto-rows: 220px;
    }

    @media (min-width: 1441px) {
      grid-template-columns: repeat(5, 1fr);
      grid-auto-rows: 250px;
      gap: 1.2rem;
    }

    .gallery-item {
      border-radius: 20px;
      overflow: hidden;
      cursor: pointer;
      position: relative;
      outline: none;

      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 3px;
      }

      &--wide {
        grid-column: span 2;
      }

      &--tall {
        grid-row: span 2;
      }

      &--large {
        grid-column: span 2;
        grid-row: span 2;
      }

      @media (max-width: 480px) {
        &--wide { grid-column: span 2; }
        &--tall { grid-row: span 2; }
        &--large { grid-column: span 2; grid-row: span 2; }
      }

      .gallery-card {
        width: 100%;
        height: 100%;
        position: relative;
        overflow: hidden;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.03);
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
        border: 1px solid rgba(255, 255, 255, 0.06);
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);

        .gallery-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
          position: relative;
          z-index: 1;
        }

        .gallery-overlay {
          position: absolute;
          inset: 0;
          background: rgba(10, 14, 26, 0.65);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transition: all 0.4s cubic-bezier(0.22, 1, 0.36, 1);
          transform: translateY(8px);
          z-index: 2;

          .overlay-content {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 0.5rem;
            color: var(--text-primary);
            transform: translateY(10px);
            transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);

            .app-icon { font-size: 1.3rem; opacity: 0.8; }
            span {
              font-family: var(--font-heading);
              font-size: 0.9rem;
              font-weight: 300;
              text-align: center;
              padding: 0 0.5rem;
            }
          }
        }

        @media (hover: hover) {
          &:hover {
            .gallery-img { transform: scale(1.1); }
            .gallery-overlay { opacity: 1; transform: translateY(0); }
            .overlay-content { transform: translateY(0); }
          }
        }
      }
    }
  }

  .empty-state {
    text-align: center;
    padding: 4rem 2rem;
    color: var(--text-secondary);
    font-weight: 300;
    position: relative;
    z-index: 1;
  }
}
</style>

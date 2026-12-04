<template>
  <div v-if="images?.length" class="image-gallery">
    <button
      v-for="(src, i) in images"
      :key="i"
      type="button"
      class="image-gallery-trigger"
      :aria-label="`Open image ${i + 1}`"
      @click="openAt(i)"
    >
      <img
        :src="src"
        :alt="`Gallery image ${i + 1}`"
        class="image-gallery-item"
        loading="lazy"
        decoding="async"
      />
    </button>

    <UiMediaLightbox
      v-model:is-open="isLightboxOpen"
      v-model:current-index="activeIndex"
      :items="lightboxItems"
    />
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  images?: string[]
}>()

const isLightboxOpen = ref(false)
const activeIndex = ref(0)

const lightboxItems = computed(() =>
  (props.images ?? []).map((src, i) => ({
    src,
    label: `Photo ${i + 1}`,
  })),
)

function openAt(index: number) {
  activeIndex.value = index
  isLightboxOpen.value = true
}
</script>

<style scoped>
.image-gallery {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  gap: 1rem;
  margin: 2rem 0;
  padding-bottom: 0.5rem;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}

.image-gallery::-webkit-scrollbar {
  height: 6px;
}

.image-gallery::-webkit-scrollbar-track {
  background: transparent;
}

.image-gallery::-webkit-scrollbar-thumb {
  background: var(--accent);
  border-radius: 3px;
}

.image-gallery-trigger {
  flex: 0 0 auto;
  padding: 0;
  border: none;
  background: transparent;
  scroll-snap-align: center;
  cursor: zoom-in;
  border-radius: 16px;
}

.image-gallery-item {
  height: 250px;
  display: block;
  border-radius: 16px;
  object-fit: cover;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  transition: transform 0.25s ease, border-color 0.25s ease;
}

.image-gallery-trigger:hover .image-gallery-item {
  transform: scale(1.02);
  border-color: rgba(201, 168, 124, 0.45);
}
</style>

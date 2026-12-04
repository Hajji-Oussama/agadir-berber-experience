<template>
  <Teleport to="body">
    <Transition name="lightbox">
      <div
        v-if="isOpen && currentItem"
        class="lightbox"
        ref="lightboxEl"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        :aria-label="$t('gallery.lightbox.close')"
        @click.self="close"
      >
        <div class="lightbox-bg"></div>

        <button
          type="button"
          class="lightbox-close"
          :aria-label="$t('gallery.lightbox.close')"
          @click="close"
        >
          <AppIcon name="times" />
        </button>

        <button
          v-if="items.length > 1"
          type="button"
          class="lightbox-nav lightbox-nav--prev"
          :disabled="currentIndex === 0"
          :aria-label="$t('gallery.lightbox.previous')"
          @click="prev"
        >
          <AppIcon name="chevron-left" />
        </button>

        <div
          class="lightbox-image-wrapper"
          :key="currentIndex"
          @touchstart="onTouchStart"
          @touchmove="onTouchMove"
          @touchend="onTouchEnd"
        >
          <div class="lightbox-image-container" :style="pinchStyle">
            <img
              :src="currentItem.src"
              :alt="currentItem.label || `Image ${currentIndex + 1}`"
              class="lightbox-image"
              draggable="false"
              decoding="async"
            />
          </div>
        </div>

        <button
          v-if="items.length > 1"
          type="button"
          class="lightbox-nav lightbox-nav--next"
          :disabled="currentIndex === items.length - 1"
          :aria-label="$t('gallery.lightbox.next')"
          @click="next"
        >
          <AppIcon name="chevron-right" />
        </button>

        <div class="lightbox-bottom">
          <span v-if="currentItem.label" class="lightbox-label">{{ currentItem.label }}</span>
          <span class="lightbox-counter">{{ currentIndex + 1 }} / {{ items.length }}</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
export interface LightboxImageItem {
  src: string
  label?: string
}

const props = defineProps<{
  isOpen: boolean
  items: LightboxImageItem[]
  currentIndex: number
}>()

const emit = defineEmits<{
  'update:isOpen': [value: boolean]
  'update:currentIndex': [value: number]
}>()

const lightboxEl = ref<HTMLElement | null>(null)
const pinch = ref({ scale: 1, lastDist: 0 })
let pinchStartDist = 0
let pinchBaseScale = 1
let swipeStartX = 0
let swipeStartY = 0
let trackingSwipe = false

const currentItem = computed(() => props.items[props.currentIndex])

const pinchStyle = computed(() => ({
  transform: `scale(${pinch.value.scale})`,
  transition: pinch.value.lastDist === 0 ? 'transform 0.2s ease' : 'none',
}))

function close() {
  pinch.value.scale = 1
  emit('update:isOpen', false)
}

function next() {
  if (props.currentIndex < props.items.length - 1) {
    pinch.value.scale = 1
    emit('update:currentIndex', props.currentIndex + 1)
  }
}

function prev() {
  if (props.currentIndex > 0) {
    pinch.value.scale = 1
    emit('update:currentIndex', props.currentIndex - 1)
  }
}

function onKeydown(e: KeyboardEvent) {
  if (!props.isOpen) return
  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
  if (e.key === 'Escape') {
    close()
  } else if (e.key === 'ArrowRight') {
    isRtl ? prev() : next()
  } else if (e.key === 'ArrowLeft') {
    isRtl ? next() : prev()
  }
}

function getDistance(touches: TouchList) {
  const dx = touches[0].clientX - touches[1].clientX
  const dy = touches[0].clientY - touches[1].clientY
  return Math.sqrt(dx * dx + dy * dy)
}

function onTouchStart(e: TouchEvent) {
  if (e.touches.length === 2) {
    trackingSwipe = false
    pinchStartDist = getDistance(e.touches)
    pinchBaseScale = pinch.value.scale
  } else if (e.touches.length === 1 && pinch.value.scale === 1) {
    trackingSwipe = true
    swipeStartX = e.touches[0].clientX
    swipeStartY = e.touches[0].clientY
  }
}

function onTouchMove(e: TouchEvent) {
  if (e.touches.length === 2) {
    e.preventDefault()
    const dist = getDistance(e.touches)
    const ratio = dist / pinchStartDist
    pinch.value.scale = Math.max(0.5, Math.min(6, pinchBaseScale * ratio))
    pinch.value.lastDist = dist
  }
}

function onTouchEnd(e: TouchEvent) {
  if (pinchStartDist > 0) {
    pinchStartDist = 0
    pinchBaseScale = 1
    pinch.value.scale = Math.max(1, Math.min(5, pinch.value.scale))
    pinch.value.lastDist = 0
  }
  if (trackingSwipe && e.changedTouches.length === 1) {
    trackingSwipe = false
    const dx = e.changedTouches[0].clientX - swipeStartX
    const dy = e.changedTouches[0].clientY - swipeStartY
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
      if (dx < 0) {
        isRtl ? prev() : next()
      } else {
        isRtl ? next() : prev()
      }
    }
  }
}

watch(
  () => props.isOpen,
  (open) => {
    if (!import.meta.client) return
    if (open) {
      pinch.value.scale = 1
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKeydown)
      nextTick(() => lightboxEl.value?.focus())
    } else {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped lang="scss">
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 10050;
  display: flex;
  align-items: center;
  justify-content: center;
  outline: none;

  .lightbox-bg {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.92);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
  }

  .lightbox-close {
    position: absolute;
    top: calc(env(safe-area-inset-top, 0px) + 1rem);
    right: 1rem;
    z-index: 10;
    min-width: 44px;
    min-height: 44px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.16);
    color: var(--text-primary);
    font-size: 1.15rem;
    cursor: pointer;
    transition: all 0.25s ease;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
      background: rgba(255, 255, 255, 0.16);
      border-color: var(--accent);
      transform: scale(1.06);
    }
  }

  .lightbox-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 10;
    min-width: 44px;
    min-height: 44px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: var(--text-primary);
    font-size: 1.1rem;
    cursor: pointer;
    transition: all 0.25s ease;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.16);
      border-color: var(--accent);
      transform: translateY(-50%) scale(1.08);
    }

    &:disabled {
      opacity: 0.22;
      cursor: default;
    }

    &--prev {
      left: 1.25rem;
      @media (max-width: 768px) {
        left: 0.6rem;
      }
    }

    &--next {
      right: 1.25rem;
      @media (max-width: 768px) {
        right: 0.6rem;
      }
    }
  }

  .lightbox-image-wrapper {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    max-width: 90vw;
    max-height: 82vh;
    overflow: hidden;
    touch-action: pan-y pinch-zoom;

    .lightbox-image-container {
      display: flex;
      align-items: center;
      justify-content: center;
      will-change: transform;
      transform-origin: center center;

      .lightbox-image {
        max-width: 90vw;
        max-height: 82vh;
        object-fit: contain;
        border-radius: 10px;
        box-shadow: 0 20px 80px rgba(0, 0, 0, 0.55);
        user-select: none;
        -webkit-user-drag: none;
        pointer-events: none;
      }
    }
  }

  .lightbox-bottom {
    position: absolute;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 1.25rem);
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 1.25rem;
    padding: 0.55rem 1.35rem;
    background: rgba(10, 14, 26, 0.72);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-radius: 60px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    max-width: calc(100vw - 2rem);

    .lightbox-label {
      font-family: var(--font-heading);
      font-size: 0.86rem;
      font-weight: 300;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .lightbox-counter {
      font-size: 0.8rem;
      color: var(--text-secondary);
      font-weight: 400;
      white-space: nowrap;
    }
  }
}

.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 0.25s ease;
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}

[dir="rtl"] {
  .lightbox-nav {
    &--prev {
      left: auto;
      right: 1.25rem;
      transform: translateY(-50%) scaleX(-1);
      @media (max-width: 768px) {
        right: 0.6rem;
      }
    }
    &--next {
      right: auto;
      left: 1.25rem;
      transform: translateY(-50%) scaleX(-1);
      @media (max-width: 768px) {
        left: 0.6rem;
      }
    }
  }

  .lightbox-close {
    right: auto;
    left: 1rem;
  }

  .lightbox-bottom {
    flex-direction: row-reverse;
  }
}
</style>

<template>
  <div class="load-more-wrap">
    <button
      type="button"
      class="load-more-btn"
      :disabled="loading || isOffline"
      @click="$emit('loadMore')"
    >
      <span>{{ isOffline ? offlineLabel : label }}</span>
      <span v-if="!isOffline && remainingCount > 0" class="load-more-btn__count">
        +{{ remainingCount }}
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    remainingCount?: number
    loading?: boolean
    isOffline?: boolean
    label?: string
    offlineLabel?: string
  }>(),
  {
    remainingCount: 0,
    loading: false,
    isOffline: false,
    label: 'Load More',
    offlineLabel: 'Offline — reconnect to load more',
  },
)

defineEmits<{
  loadMore: []
}>()
</script>

<style scoped lang="scss">
.load-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: 2.75rem;
}

.load-more-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 0.85rem 2.1rem;
  min-height: 48px;
  border-radius: 60px;
  background: rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(201, 168, 124, 0.4);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 0.92rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover:not(:disabled) {
    background: var(--accent);
    border-color: var(--accent);
    color: #0a0e1a;
    transform: translateY(-2px);
    box-shadow: 0 12px 32px rgba(201, 168, 124, 0.25);

    .load-more-btn__count {
      background: rgba(10, 14, 26, 0.18);
      color: #0a0e1a;
    }
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
}

.load-more-btn__count {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: rgba(201, 168, 124, 0.16);
  color: var(--accent);
  font-size: 0.78rem;
  font-weight: 600;
}
</style>

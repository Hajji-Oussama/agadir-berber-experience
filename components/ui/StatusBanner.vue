<template>
  <div class="status-banner glass-card" :class="`status-banner--${tone}`" role="status">
    <div class="status-banner__icon">
      <AppIcon :name="iconName" />
    </div>
    <div class="status-banner__body">
      <h3 v-if="title" class="status-banner__title">{{ title }}</h3>
      <p class="status-banner__message">{{ message }}</p>
    </div>
    <button
      v-if="actionLabel"
      type="button"
      class="status-banner__action"
      @click="$emit('action')"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tone?: 'info' | 'warning' | 'error' | 'empty'
    title?: string
    message: string
    actionLabel?: string
  }>(),
  {
    tone: 'info',
    title: '',
    actionLabel: '',
  },
)

defineEmits<{
  action: []
}>()

const iconName = computed(() => {
  if (props.tone === 'warning' || props.tone === 'error') return 'alert-circle'
  if (props.tone === 'empty') return 'search'
  return 'info-circle'
})
</script>

<style scoped lang="scss">
.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 1.5rem;
  max-width: 780px;
  margin: 1.5rem auto;
  padding: 1.35rem 1.75rem;
  border-radius: 16px;
  border-inline-start: 4px solid var(--accent);
}

.status-banner--warning,
.status-banner--error {
  border-inline-start-color: #f59e0b;

  .status-banner__icon {
    color: #f59e0b;
  }
}

.status-banner__icon {
  color: var(--accent);
  font-size: 1.4rem;
  flex-shrink: 0;
}

.status-banner__body {
  flex: 1;
  min-width: 0;
}

.status-banner__title {
  font-family: var(--font-heading);
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--text-primary);
  margin: 0 0 0.25rem;
}

.status-banner__message {
  color: var(--text-secondary);
  font-size: 0.92rem;
  font-weight: 300;
  line-height: 1.55;
  margin: 0;
}

.status-banner__action {
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  background: rgba(201, 168, 124, 0.14);
  border: 1px solid rgba(201, 168, 124, 0.45);
  color: var(--accent);
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.25s ease;

  &:hover {
    background: var(--accent);
    color: #0a0e1a;
  }
}

@media (max-width: 640px) {
  .status-banner {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

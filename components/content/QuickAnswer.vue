<template>
  <aside class="quick-answer glass-card" aria-label="Quick summary answer">
    <div class="quick-answer__head">
      <span class="quick-answer__badge">
        <AppIcon name="sparkles" :size="15" />
        <span>Quick Answer</span>
      </span>
      <h3 v-if="title" class="quick-answer__title">{{ title }}</h3>
    </div>
    <p v-if="formattedAnswer" class="quick-answer__text">
      {{ formattedAnswer }}
    </p>
    <div v-else class="quick-answer__text">
      <slot />
    </div>
  </aside>
</template>

<script setup lang="ts">
import { useCurrency } from '~/composables/useCurrency'

const props = withDefaults(
  defineProps<{
    title?: string
    answer?: string
  }>(),
  {
    title: '',
    answer: '',
  }
)

const { formatInlineMadPrices } = useCurrency()

const formattedAnswer = computed(() =>
  props.answer ? formatInlineMadPrices(props.answer) : ''
)
</script>

<style scoped lang="scss">
.quick-answer {
  margin: 1.75rem 0;
  padding: 1.35rem 1.5rem;
  border-radius: 16px;
  border: 1px solid rgba(var(--accent-rgb, 201, 168, 124), 0.35);
  border-inline-start: 4px solid var(--accent);
  background:
    linear-gradient(135deg, rgba(201, 168, 124, 0.08), rgba(255, 255, 255, 0.02)),
    rgba(10, 14, 26, 0.65);
}

.quick-answer__head {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-bottom: 0.6rem;
}

.quick-answer__badge {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background: rgba(201, 168, 124, 0.15);
  border: 1px solid rgba(201, 168, 124, 0.4);
  color: var(--accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.quick-answer__title {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.35;
}

.quick-answer__text {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.96rem;
  line-height: 1.65;
}
</style>

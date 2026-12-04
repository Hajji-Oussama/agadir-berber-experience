<template>
  <span
    v-if="formattedPrice"
    class="price-display"
    :class="[`price-display--${size}`]"
  >
    <span v-if="prefix" class="price-display__prefix">{{ prefix }}</span>
    <span class="price-display__amount">{{ formattedPrice }}</span>
    <small v-if="secondaryMad" class="price-display__mad">({{ secondaryMad }})</small>
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    price?: string | number | null
    showSecondaryMad?: boolean
    size?: 'sm' | 'md' | 'lg' | 'xl'
    prefix?: string
  }>(),
  {
    price: null,
    showSecondaryMad: false,
    size: 'md',
    prefix: '',
  },
)

const { activeCurrency, parseMadPrice, formatPrice } = useCurrency()

const madValue = computed(() => parseMadPrice(props.price))

const formattedPrice = computed(() => {
  if (madValue.value !== null) {
    return formatPrice(madValue.value)
  }
  return typeof props.price === 'string' ? props.price.trim() : ''
})

const secondaryMad = computed(() => {
  if (!props.showSecondaryMad || madValue.value === null || activeCurrency.value === 'MAD') {
    return ''
  }
  return formatPrice(madValue.value, 'MAD')
})
</script>

<style scoped>
.price-display {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  font-family: var(--font-heading);
  font-weight: 600;
  color: var(--accent);
  line-height: 1.1;
  white-space: nowrap;
}

.price-display--sm {
  font-size: 0.9rem;
}

.price-display--md {
  font-size: 1.45rem;
}

.price-display--lg {
  font-size: 2rem;
}

.price-display--xl {
  font-size: 2.4rem;
}

.price-display__prefix {
  font-size: 0.72em;
  font-weight: 400;
  color: var(--text-secondary);
}

.price-display__mad {
  font-family: var(--font-body);
  font-size: 0.45em;
  font-weight: 400;
  color: var(--text-secondary);
  opacity: 0.85;
}
</style>

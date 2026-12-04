<template>
  <span v-if="formattedText" class="inline-price">
    {{ formattedText }}<template v-if="suffix"> {{ suffix }}</template>
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    mad?: number | string | null
    min?: number | string | null
    max?: number | string | null
    suffix?: string
  }>(),
  {
    mad: null,
    min: null,
    max: null,
    suffix: '',
  },
)

const { locale } = useI18n()
const { activeCurrency, parseMadPrice, formatPrice } = useCurrency()

function formatSingle(raw: number | string | null | undefined): string {
  const num = parseMadPrice(raw)
  if (num === null) return ''
  if (activeCurrency.value === 'MAD' && locale.value === 'ar') {
    return `${num} درهم`
  }
  return formatPrice(num)
}

const formattedText = computed(() => {
  if (props.min != null && props.max != null) {
    const low = formatSingle(props.min)
    const high = formatSingle(props.max)
    if (low && high) {
      if (activeCurrency.value === 'MAD') {
        const lowNum = parseMadPrice(props.min)
        const highNum = parseMadPrice(props.max)
        if (lowNum !== null && highNum !== null) {
          return locale.value === 'ar' ? `${lowNum} – ${highNum} درهم` : `${lowNum} – ${highNum} MAD`
        }
      }
      return `${low} – ${high}`
    }
  }
  return formatSingle(props.mad)
})
</script>

<style scoped>
.inline-price {
  font-weight: 600;
  color: var(--accent);
  white-space: nowrap;
}
</style>

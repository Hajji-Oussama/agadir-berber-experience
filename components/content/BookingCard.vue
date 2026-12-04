<template>
  <div class="booking-card">
    <div class="booking-card-title" v-if="title">{{ title }}</div>
    <UiPriceDisplay v-if="price != null && price !== ''" :price="price" size="xl" class="booking-card-price" />
    <UiStatusBanner
      v-if="offlineMessage"
      tone="warning"
      :message="offlineMessage"
    />
    <a
      :href="href"
      target="_blank"
      rel="noopener noreferrer"
      class="booking-card-btn"
      @click="handleBookingClick"
    >
      <AppIcon name="whatsapp" />
      {{ $t('services.book_now') }}
    </a>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { buildWhatsAppUrl, isExternalUrl, normalizeLocale } from '~/composables/useWhatsApp'
import { parseMadPrice } from '~/composables/useCurrency'
import { createLogger } from '~/utils/logger'
import { useOnlineStatus } from '~/composables/useSafeAsync'

const props = defineProps<{
  title?: string
  price?: string | number
  link?: string
}>()

const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const { locale, t } = useI18n()
const logger = createLogger('BookingCard')
const { isOffline } = useOnlineStatus()
const offlineMessage = ref('')

const numericMadPrice = computed<number | null>(() => parseMadPrice(props.price))

// SSR-safe: crawlers / no-JS users get a valid wa.me href at render time.
// - External `link` (http… / https://wa.me…) is used verbatim.
// - Internal route or missing `link` auto-builds a localized WhatsApp URL.
const href = computed(() => {
  if (props.link && isExternalUrl(props.link)) return props.link.trim()
  return buildWhatsAppUrl(
    { title: props.title, price: numericMadPrice.value ?? props.price },
    normalizeLocale(locale.value),
  )
})

const conversionSendTo = computed(() =>
  String(runtimeConfig.public.googleAdsConversionSendTo || 'AW-18442780708/RLcWCMzOwq8dEKSAmtpE'),
)

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void }

function gtag_report_conversion(url: string) {
  let redirected = false
  const callback = function () {
    if (redirected) return
    redirected = true
    if (typeof url !== 'undefined' && url) {
      window.location.href = url
    }
  }

  const isAdminRoute = route?.path?.startsWith('/admin') || (import.meta.client && window.location.pathname.startsWith('/admin'))
  const gtagWindow = window as GtagWindow
  if (import.meta.client && !isAdminRoute && typeof gtagWindow.gtag === 'function') {
    try {
      const timer = setTimeout(callback, 600)
      gtagWindow.gtag('event', 'conversion', {
        send_to: conversionSendTo.value,
        value: 1.0,
        currency: 'MAD',
        event_callback: () => {
          clearTimeout(timer)
          callback()
        },
      })
    } catch (err) {
      logger.warn('gtag_report_conversion', 'Conversion tracking failed; falling back to redirect', { cause: String(err) })
      callback()
    }
  }
  else {
    callback()
  }
  return false
}

function handleBookingClick(event: MouseEvent) {
  // Prevent the default link navigation so the conversion fires first.
  event.preventDefault()
  offlineMessage.value = ''
  if (isOffline.value || (import.meta.client && typeof navigator !== 'undefined' && navigator.onLine === false)) {
    offlineMessage.value = t('blog.offline_notice')
    logger.warn('handleBookingClick', 'Blocked WhatsApp redirect while offline')
    return
  }
  gtag_report_conversion(href.value)
}
</script>

<style scoped>
.booking-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
  margin: 2rem 0;
  padding: 2rem;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.05);
  background-image: linear-gradient(135deg, rgba(201, 168, 124, 0.08) 0%, rgba(255, 255, 255, 0.02) 100%);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(201, 168, 124, 0.35);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
}

.booking-card-title {
  font-family: var(--font-heading);
  font-size: 1.4rem;
  font-weight: 400;
  color: var(--text-primary);
}

.booking-card-price {
  font-family: var(--font-heading);
  font-size: 2.4rem;
  font-weight: 600;
  color: var(--accent);
  line-height: 1;
}

.booking-card-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.85rem 2rem;
  min-height: 48px;
  border-radius: 60px;
  background: #25D366;
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.3s ease;
  box-shadow: 0 8px 25px rgba(37, 211, 102, 0.3);

  .app-icon {
    font-size: 1.15rem;
  }

  &:hover {
    background: #20bd5a;
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 12px 30px rgba(37, 211, 102, 0.45);
  }
}

.booking-card-btn--disabled {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-secondary);
  box-shadow: none;
  cursor: default;
}
</style>

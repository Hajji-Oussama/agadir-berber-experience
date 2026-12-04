import { useCurrency } from '~/composables/useCurrency'
import {
  buildWhatsAppUrl as buildLocalizedWhatsAppUrl,
  normalizeLocale,
  type WhatsAppBookingInput,
} from '~/composables/useWhatsApp'
import { createLogger } from '~/utils/logger'
import { isNetworkError } from '~/composables/useSafeAsync'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    gtag?: (...args: unknown[]) => void
  }
}

export type BookingItem = WhatsAppBookingInput

export const isBookingLoading = ref(false)
export const bookingError = ref<string | null>(null)
let bookingTimer: ReturnType<typeof setTimeout> | null = null

const logger = createLogger('useBooking')

function resolveLocale(explicit?: unknown): 'en' | 'fr' | 'ar' {
  if (explicit) return normalizeLocale(explicit)
  try {
    return normalizeLocale(useI18n().locale.value)
  } catch {
    return 'en'
  }
}

function isAdminContext(): boolean {
  try {
    const route = useRoute()
    if (route?.path?.startsWith('/admin')) return true
  } catch {
    // outside setup
  }
  if (import.meta.client && window.location.pathname.startsWith('/admin')) {
    return true
  }
  return false
}

export function useBooking() {
  const { activeCurrency, parseMadPrice, convertFromMad } = useCurrency()
  const bookingLocale = resolveLocale()

  function firePixel(item: BookingItem | null) {
    if (isAdminContext()) return
    const pixelPayload: Record<string, unknown> = {
      content_name: item?.name || item?.title || 'Bourmi Trip',
      currency: activeCurrency.value,
    }
    const mad = item?.price != null ? parseMadPrice(item.price) : null
    if (mad !== null) {
      pixelPayload.value = convertFromMad(mad)
    }
    if (import.meta.client && window.fbq) {
      try {
        window.fbq('track', 'Lead', pixelPayload)
      } catch (err) {
        logger.warn('firePixel', 'Meta Pixel Lead tracking failed', { cause: String(err) })
      }
    }
  }

  /** Localized, SSR-safe wa.me URL (delegates to useWhatsApp; preserves UTM/promo suffixes). */
  function buildWhatsAppUrl(item: BookingItem | null = null, localeOverride?: unknown) {
    return buildLocalizedWhatsAppUrl(item, localeOverride ?? bookingLocale)
  }

  function handleBooking(item: BookingItem | null = null, localeOverride?: unknown) {
    if (!import.meta.client) return
    bookingError.value = null

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const targetLocale = resolveLocale(localeOverride)
      bookingError.value =
        targetLocale === 'ar'
          ? 'يبدو أنك غير متصل بالإنترنت. يرجى التحقق من اتصالك والمحاولة مجدداً.'
          : targetLocale === 'fr'
            ? 'Vous semblez hors ligne. Vérifiez votre connexion et réessayez.'
            : 'You appear to be offline. Please check your connection and try again.'
      logger.warn('handleBooking', 'Booking trigger paused while browser is offline')
    }

    try {
      firePixel(item)
      const url = buildWhatsAppUrl(item, localeOverride ?? bookingLocale)
      if (bookingTimer) clearTimeout(bookingTimer)
      isBookingLoading.value = true

      // 1. Fire tracking on public routes only (never on /admin*)
      if (!isAdminContext()) {
        if (window.fbq) {
          try {
            window.fbq('trackCustom', 'WhatsAppClick')
          } catch (err) {
            logger.warn('handleBooking', 'Meta Pixel custom event failed', { cause: String(err) })
          }
        }
        if (typeof window.gtag === 'function') {
          try {
            window.gtag('event', 'generate_lead', {
              method: 'whatsapp',
              content_name: item?.name || item?.title || 'general',
            })
          } catch (err) {
            logger.warn('handleBooking', 'Google gtag event failed', { cause: String(err) })
          }
        }
      }

      // 2. Redirect using location.href to bypass iOS Safari Popup Blocker
      window.location.href = url

      // 3. Reset loading state after delay
      bookingTimer = setTimeout(() => {
        isBookingLoading.value = false
        bookingTimer = null
      }, 1000)
    } catch (err) {
      isBookingLoading.value = false
      const offline = isNetworkError(err)
      logger.error('handleBooking', 'Failed to launch WhatsApp booking', err, { offline })
      bookingError.value = 'Unable to open WhatsApp right now. Please try again.'
    }
  }

  return { handleBooking, buildWhatsAppUrl, isBookingLoading, bookingError }
}

<script setup lang="ts">
import seoConfig from '~/data/seoConfig.json'

const route = useRoute()
const { locale } = useI18n()
const localePath = useLocalePath()
const runtimeConfig = useRuntimeConfig()
const googleAdsId = String(runtimeConfig.public.googleAdsId || 'AW-18442780708')
const isPublicRoute = computed(() => !route.path.startsWith('/admin'))

const bannerDismissed = ref(false)
const bannerCfg = computed(() => seoConfig.announcementBanner)
const bannerMessage = computed(() => {
  const msgs = bannerCfg.value?.messages as Record<string, string> | undefined
  if (!msgs) return ''
  return msgs[locale.value] || msgs.en || ''
})
const showAnnouncementBanner = computed(
  () =>
    isPublicRoute.value &&
    Boolean(bannerCfg.value?.enabled) &&
    !bannerDismissed.value &&
    bannerMessage.value.trim() !== ''
)
const bannerLinkTarget = computed(() => {
  const raw = String(bannerCfg.value?.link || '').trim()
  if (!raw) return ''
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  return localePath(raw)
})
const isExternalBannerLink = computed(() =>
  /^https?:\/\//i.test(String(bannerCfg.value?.link || '').trim())
)

function dismissBanner(): void {
  bannerDismissed.value = true
  if (import.meta.client) {
    try {
      sessionStorage.setItem('abe-announcement-dismissed', '1')
    } catch {
      // non-fatal
    }
  }
}

// Load Google Ads gtag.js strictly on public routes (never on /admin*).
useHead(() => {
  if (!isPublicRoute.value || !googleAdsId) return {}
  return {
    script: [
      {
        key: 'gtag-lib',
        src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleAdsId)}`,
        async: true,
      },
      {
        key: 'gtag-init',
        innerHTML: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${googleAdsId}');`,
        type: 'text/javascript',
      },
    ],
  }
})

onMounted(() => {
  if (import.meta.client) {
    if (googleAdsId) {
      ;(window as unknown as Record<string, unknown>)[`ga-disable-${googleAdsId}`] = false
    }
    try {
      if (sessionStorage.getItem('abe-announcement-dismissed') === '1') {
        bannerDismissed.value = true
      }
    } catch {
      // ignore storage errors
    }
  }
})
</script>

<template>
  <div class="app-layout">
    <AppHeader />
    <main class="app-main">
      <div v-if="showAnnouncementBanner" class="site-announcement" role="region" aria-label="Site announcement">
        <div class="site-announcement-inner">
          <span class="site-announcement-dot" aria-hidden="true"></span>
          <a
            v-if="bannerLinkTarget && isExternalBannerLink"
            :href="bannerLinkTarget"
            target="_blank"
            rel="noopener"
            class="site-announcement-text site-announcement-link"
          >
            {{ bannerMessage }}
          </a>
          <NuxtLink
            v-else-if="bannerLinkTarget"
            :to="bannerLinkTarget"
            class="site-announcement-text site-announcement-link"
          >
            {{ bannerMessage }}
          </NuxtLink>
          <span v-else class="site-announcement-text">{{ bannerMessage }}</span>
          <button
            type="button"
            class="site-announcement-close"
            aria-label="Dismiss announcement"
            @click="dismissBanner"
          >
            ✕
          </button>
        </div>
      </div>
      <slot />
    </main>
    <AppFooter />
    <WhatsAppFloat />
    <UiToastNotification />
  </div>
</template>

<style scoped lang="scss">
.app-main {
  padding-top: 6rem;
  min-height: 70vh;
}

.site-announcement {
  width: min(92%, 1120px);
  margin: 0.25rem auto 1rem;
}

.site-announcement-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 0.55rem 1rem;
  border-radius: 60px;
  border: 1px solid rgba(201, 168, 124, 0.35);
  background: rgba(10, 14, 26, 0.78);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: var(--text-primary);
  font-size: 0.82rem;
}

.site-announcement-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  flex-shrink: 0;
}

.site-announcement-text {
  text-align: center;
  line-height: 1.4;
}

.site-announcement-link {
  color: var(--text-primary);
  text-decoration: none;
  transition: color 0.2s ease;

  &:hover {
    color: var(--accent);
  }
}

.site-announcement-close {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
}
</style>

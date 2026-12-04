<script setup lang="ts">
const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const googleAdsId = String(runtimeConfig.public.googleAdsId || 'AW-18442780708')
const isPublicRoute = computed(() => !route.path.startsWith('/admin'))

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
  if (import.meta.client && googleAdsId) {
    ;(window as unknown as Record<string, unknown>)[`ga-disable-${googleAdsId}`] = false
  }
})
</script>

<template>
  <div class="app-layout">
    <AppHeader />
    <main class="app-main">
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
</style>

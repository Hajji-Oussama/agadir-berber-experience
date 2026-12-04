<template>
  <div class="admin-shell" dir="ltr">
    <!-- 1. Session check skeleton: nothing else exists in DOM yet -->
    <div v-if="isChecking" class="admin-checking">
      <div class="admin-spinner">CMS Studio…</div>
    </div>

    <!-- 2. Lock screen: the ONLY element rendered when unauthenticated -->
    <AdminLockScreen v-else-if="!isAuthenticated" @authenticated="handleAuth" />

    <!-- 3. Authenticated pages: completely ABSENT from DOM until then -->
    <slot v-else />
  </div>
</template>

<script setup lang="ts">
import { createLogger } from '~/utils/logger'
import { runSafeAsync } from '~/composables/useSafeAsync'

const logger = createLogger('layouts/admin')
const runtimeConfig = useRuntimeConfig()
const googleAdsId = String(runtimeConfig.public.googleAdsId || 'AW-18442780708')

const isChecking = ref(true)
const isAuthenticated = ref(false)

async function checkSession(): Promise<boolean> {
  const { data } = await runSafeAsync(
    () => $fetch<{ authenticated: boolean }>('/api/admin/auth/check'),
    { context: 'layouts/admin', fnName: 'checkSession', fallback: { authenticated: false } },
  )
  return data?.authenticated === true
}

function setAuthenticated(value: boolean): void {
  isAuthenticated.value = value
}

async function handleAuth(): Promise<void> {
  setAuthenticated(true)
}

provide('admin-auth', {
  isAuthenticated: readonly(isAuthenticated),
  setAuthenticated,
})

onMounted(async () => {
  if (import.meta.client && googleAdsId) {
    ;(window as unknown as Record<string, unknown>)[`ga-disable-${googleAdsId}`] = true
  }
  logger.info('onMounted', 'Checking admin studio session')
  setAuthenticated(await checkSession())
  isChecking.value = false
})
</script>

<style scoped>
.admin-shell {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--bg-gradient);
  color: var(--text-primary);
}

.admin-checking {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
}

.admin-spinner {
  color: var(--accent);
  font-size: 1rem;
  animation: admin-pulse 1.2s ease-in-out infinite;
}

@keyframes admin-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
</style>

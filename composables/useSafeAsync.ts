import { createLogger } from '~/utils/logger'

export interface SafeAsyncOptions<T> {
  context?: string
  fnName?: string
  fallback?: T
  onError?: (err: unknown, offline: boolean) => void
}

const isOnlineState = ref(true)
let listenersAttached = false

function attachConnectivityListeners(): void {
  if (!import.meta.client || listenersAttached) return
  listenersAttached = true
  isOnlineState.value = navigator.onLine
  window.addEventListener('online', () => {
    isOnlineState.value = true
  })
  window.addEventListener('offline', () => {
    isOnlineState.value = false
  })
}

export function isNetworkError(err: unknown): boolean {
  if (import.meta.client && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true
  }
  if (!err) return false
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
        ? err.toLowerCase()
        : ''
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('err_internet_disconnected') ||
    msg.includes('load failed') ||
    msg.includes('econnrefused') ||
    msg.includes('timeout')
  )
}

export function useOnlineStatus() {
  if (import.meta.client) {
    attachConnectivityListeners()
  }
  return {
    isOnline: readonly(isOnlineState),
    isOffline: computed(() => !isOnlineState.value),
  }
}

export async function runSafeAsync<T>(
  task: () => Promise<T> | T,
  options: SafeAsyncOptions<T> = {},
): Promise<{ data: T | undefined; error: Error | null; offline: boolean }> {
  const logger = createLogger(options.context ?? 'useSafeAsync')
  const fnName = options.fnName ?? 'runSafeAsync'

  if (import.meta.client) {
    attachConnectivityListeners()
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineErr = new Error('Network offline')
      logger.warn(fnName, 'Skipped or degraded due to offline browser state')
      options.onError?.(offlineErr, true)
      return { data: options.fallback, error: offlineErr, offline: true }
    }
  }

  try {
    const result = await task()
    return { data: result, error: null, offline: false }
  } catch (err) {
    const offline = isNetworkError(err)
    const normalizedErr = err instanceof Error ? err : new Error(String(err ?? 'Unknown error'))
    logger.error(fnName, offline ? 'Network/offline error' : 'Operation failed', err)
    options.onError?.(normalizedErr, offline)
    return { data: options.fallback, error: normalizedErr, offline }
  }
}

export function useSafeAsync<T>(
  task: () => Promise<T>,
  options: SafeAsyncOptions<T> = {},
) {
  const { isOnline, isOffline } = useOnlineStatus()
  const data = ref<T | undefined>(options.fallback) as Ref<T | undefined>
  const pending = ref(false)
  const error = ref<Error | null>(null)
  const failedOffline = ref(false)

  async function execute(): Promise<T | undefined> {
    pending.value = true
    error.value = null
    failedOffline.value = false

    const result = await runSafeAsync(task, options)
    data.value = result.data
    error.value = result.error
    failedOffline.value = result.offline
    pending.value = false
    return result.data
  }

  return {
    data,
    pending,
    error,
    isOnline,
    isOffline: computed(() => isOffline.value || failedOffline.value),
    execute,
  }
}

const toastMessage = ref<string | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null

export function useToast() {
  function showToast(message: string, durationMs = 2200) {
    if (!message) return
    toastMessage.value = message
    if (toastTimer) clearTimeout(toastTimer)
    if (import.meta.client) {
      toastTimer = setTimeout(() => {
        toastMessage.value = null
        toastTimer = null
      }, durationMs)
    }
  }

  function dismissToast() {
    if (toastTimer) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
    toastMessage.value = null
  }

  return {
    toastMessage: readonly(toastMessage),
    showToast,
    dismissToast,
  }
}

<template>
  <Teleport to="body">
    <Transition name="toast-pop">
      <div v-if="toastMessage" class="ui-toast" role="status" aria-live="polite">
        <span class="ui-toast__dot" aria-hidden="true"></span>
        <span class="ui-toast__text">{{ toastMessage }}</span>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const { toastMessage } = useToast()
</script>

<style scoped lang="scss">
.ui-toast {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 5.25rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  max-width: calc(100vw - 2rem);
  padding: 0.65rem 1.25rem;
  border-radius: 999px;
  background: rgba(10, 14, 26, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(201, 168, 124, 0.45);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  color: var(--text-primary);
  font-size: 0.86rem;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
}

.ui-toast__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  flex-shrink: 0;
}

.toast-pop-enter-active,
.toast-pop-leave-active {
  transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.toast-pop-enter-from,
.toast-pop-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-8px) scale(0.96);
}
</style>

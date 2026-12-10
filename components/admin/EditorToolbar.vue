<template>
  <div class="editor-toolbar">
    <div class="toolbar-scroll-wrap">
      <button
        v-if="canScrollLeft"
        type="button"
        class="toolbar-nudge toolbar-nudge--left"
        aria-label="Scroll toolbar left"
        @click="nudgeToolbar(-1)"
      >
        ‹
      </button>
      <div
        ref="actionsRef"
        class="toolbar-actions"
        role="toolbar"
        aria-label="Markdown formatting"
        @scroll="syncScrollEdges"
      >
        <div class="toolbar-group" role="group" aria-label="Text formatting">
          <button type="button" class="tool-btn tool-btn--strong" title="Bold (Ctrl+B)" @click="emit('action', 'bold')">
            B
          </button>
          <button type="button" class="tool-btn tool-btn--em" title="Italic (Ctrl+I)" @click="emit('action', 'italic')">
            I
          </button>
          <span class="tool-sep"></span>
          <button type="button" class="tool-btn" title="Heading 2" @click="emit('action', 'h2')">
            H2
          </button>
          <button type="button" class="tool-btn" title="Heading 3" @click="emit('action', 'h3')">
            H3
          </button>
          <span class="tool-sep"></span>
          <button type="button" class="tool-btn" title="Link (Ctrl+K)" @click="emit('action', 'link')">
            Link
          </button>
          <button type="button" class="tool-btn" title="Table" @click="emit('action', 'table')">
            Table
          </button>
          <span class="tool-sep"></span>
          <button type="button" class="tool-btn tool-btn--clean" title="Clean AI text" @click="emit('action', 'clean')">
            Clean AI
          </button>
        </div>
        <div class="toolbar-group" role="group" aria-label="MDC blocks and media">
          <button
            type="button"
            class="tool-btn tool-btn--mdc"
            title="Insert reactive price token"
            @click="quickInsert(':price{mad=&quot;350&quot;}')"
          >
            <AdminIcon name="tag-price" :size="14" />
            <span>:price</span>
          </button>
          <button
            type="button"
            class="tool-btn tool-btn--mdc"
            title="Insert reactive price range token"
            @click="quickInsert(':price{min=&quot;200&quot; max=&quot;350&quot;}')"
          >
            <span>:price range</span>
          </button>
          <button
            type="button"
            class="tool-btn tool-btn--mdc"
            title="Insert Quick Answer summary box"
            @click="quickInsert(':quick-answer{title=&quot;Quick Answer&quot; answer=&quot;Direct 40-word answer here.&quot;}')"
          >
            <span>Quick Answer</span>
          </button>
          <button
            type="button"
            class="tool-btn tool-btn--mdc"
            title="Insert info callout"
            @click="quickInsert(':info-alert{title=&quot;Good to know&quot; text=&quot;Free pickup from Agadir & Taghazout hotels.&quot;}')"
          >
            <span>Info Box</span>
          </button>
          <button
            type="button"
            class="tool-btn"
            title="Media library"
            @click="openMediaLibrary"
          >
            <AdminIcon name="image" :size="15" />
            <span>Media</span>
          </button>
          <button type="button" class="tool-btn" title="MDC components (Alt+C)" @click="openMdcInspector">
            <span>MDC</span>
          </button>
        </div>
      </div>
      <button
        v-if="canScrollRight"
        type="button"
        class="toolbar-nudge toolbar-nudge--right"
        aria-label="Scroll toolbar right"
        @click="nudgeToolbar(1)"
      >
        ›
      </button>
    </div>
    <div class="toolbar-stats">
      <span>{{ stats.words }} words</span>
      <span class="stats-dot">·</span>
      <span>{{ stats.lines }} lines</span>
    </div>
  </div>
</template>

<script setup lang="ts">
export type ToolbarAction = 'bold' | 'italic' | 'h2' | 'h3' | 'link' | 'table' | 'clean'
export type MediaModalMode = 'featured' | 'content'
export interface EditorSelection {
  from: number
  to: number
}

const props = withDefaults(
  defineProps<{
    stats?: { words: number; lines: number }
    captureSelection?: (() => EditorSelection | null) | null
  }>(),
  {
    stats: () => ({ words: 0, lines: 0 }),
    captureSelection: null,
  }
)

const emit = defineEmits<{
  (e: 'action', action: ToolbarAction): void
  (e: 'open-media', mode: MediaModalMode, range: EditorSelection | null): void
  (e: 'open-mdc', range: EditorSelection | null): void
  (e: 'insert-snippet', snippet: string, range: EditorSelection | null): void
}>()

function openMediaLibrary(): void {
  const range = props.captureSelection ? props.captureSelection() : null
  emit('open-media', 'content', range)
}

function openMdcInspector(): void {
  const range = props.captureSelection ? props.captureSelection() : null
  emit('open-mdc', range)
}

function quickInsert(snippet: string): void {
  const range = props.captureSelection ? props.captureSelection() : null
  emit('insert-snippet', snippet, range)
}

const actionsRef = ref<HTMLElement | null>(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
let toolbarResizeObserver: ResizeObserver | null = null

function syncScrollEdges(): void {
  const el = actionsRef.value
  if (!el) return
  const maxScroll = el.scrollWidth - el.clientWidth
  canScrollLeft.value = el.scrollLeft > 4
  canScrollRight.value = maxScroll - el.scrollLeft > 4
}

function nudgeToolbar(dir: -1 | 1): void {
  const el = actionsRef.value
  if (!el) return
  el.scrollBy({ left: dir * 180, behavior: 'smooth' })
}

let toolbarRaf = 0

function scheduleSyncScrollEdges(): void {
  if (typeof requestAnimationFrame === 'undefined') {
    syncScrollEdges()
    return
  }
  if (toolbarRaf) cancelAnimationFrame(toolbarRaf)
  toolbarRaf = requestAnimationFrame(() => {
    syncScrollEdges()
  })
}

onMounted(() => {
  scheduleSyncScrollEdges()
  if (typeof ResizeObserver !== 'undefined' && actionsRef.value) {
    toolbarResizeObserver = new ResizeObserver(() => {
      scheduleSyncScrollEdges()
    })
    toolbarResizeObserver.observe(actionsRef.value)
  }
})

onBeforeUnmount(() => {
  if (toolbarRaf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(toolbarRaf)
  toolbarResizeObserver?.disconnect()
})
</script>

<style scoped>
.editor-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.375rem 0.75rem;
  border-bottom: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  min-width: 0;
}

.toolbar-scroll-wrap {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1 1 auto;
}

.toolbar-group {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  flex-shrink: 0;
}

.toolbar-nudge {
  flex-shrink: 0;
  width: 28px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(201, 168, 124, 0.45);
  border-radius: 8px;
  background: rgba(10, 14, 26, 0.9);
  color: var(--accent);
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  z-index: 2;
}

.toolbar-nudge--left {
  margin-inline-end: 0.25rem;
}

.toolbar-nudge--right {
  margin-inline-start: 0.25rem;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.6rem;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.78rem;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.tool-btn:hover {
  background: rgba(255, 255, 255, 0.07);
  border-color: var(--glass-border);
  color: var(--text-primary);
}

.tool-btn--strong {
  font-weight: 800;
}

.tool-btn--em {
  font-style: italic;
  font-weight: 600;
}

.tool-btn--clean {
  color: var(--accent);
}

.tool-btn--mdc {
  border-color: rgba(201, 168, 124, 0.25);
  background: rgba(201, 168, 124, 0.08);
  color: var(--accent);
}

@media (max-width: 1180px) {
  .editor-toolbar {
    padding: 0.35rem 0.55rem;
    gap: 0.45rem;
  }

  .toolbar-actions {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    scroll-behavior: smooth;
  }

  .toolbar-actions::-webkit-scrollbar {
    display: none;
  }

  .tool-btn {
    min-height: 40px;
    padding: 0.35rem 0.65rem;
  }
}

@media (max-width: 767px) {
  .tool-btn {
    min-height: 44px;
    padding: 0.4rem 0.7rem;
  }
}

.tool-sep {
  width: 1px;
  height: 18px;
  background: var(--glass-border);
  margin: 0 0.25rem;
  flex-shrink: 0;
}

.toolbar-stats {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
  font-size: 0.72rem;
  color: var(--text-secondary);
  white-space: nowrap;
}

.stats-dot {
  opacity: 0.5;
}
</style>

<template>
  <section class="media-hub" aria-label="Media library">
    <div class="media-hub-bar">
      <div class="media-folders" role="tablist" aria-label="Filter media by folder">
        <button
          v-for="folder in folderTabs"
          :key="folder.value"
          type="button"
          role="tab"
          class="folder-pill"
          :class="{ 'folder-pill--active': activeFolder === folder.value }"
          :aria-selected="activeFolder === folder.value"
          @click="setFolder(folder.value)"
        >
          {{ folder.label }}
        </button>
      </div>

      <div class="media-meta-pills">
        <span
          class="mode-badge"
          :class="meta.mediaMode === 'local' ? 'mode-badge--local' : 'mode-badge--cloud'"
        >
          <AdminIcon :name="meta.mediaMode === 'local' ? 'server' : 'cloud'" :size="15" />
          <span>{{ mediaModeStatusLabel }}</span>
        </span>
        <button
          type="button"
          class="upload-toggle-btn"
          :aria-expanded="showUploader"
          @click="showUploader = !showUploader"
        >
          <AdminIcon name="upload" :size="16" />
          <span>{{ showUploader ? 'Hide Upload' : 'Upload Media' }}</span>
        </button>
      </div>
    </div>

    <UiStatusBanner
      v-if="isOffline"
      tone="warning"
      title="You appear offline"
      message="Media library browsing and uploads require an active connection to the server."
    />

    <UiStatusBanner
      v-else-if="loadError"
      tone="error"
      title="Could not load media library"
      :message="loadError"
      action-label="Retry"
      @action="loadMedia"
    />

    <div v-if="showUploader" class="upload-panel admin-glass-panel">
      <div class="upload-panel-head">
        <div>
          <h3 class="upload-panel-title">Upload Optimized Asset</h3>
          <p class="upload-panel-sub">
            {{
              meta.mediaMode === 'cloudinary'
                ? 'Signed server upload to Cloudinary (f_auto, q_auto) — max 4 MiB.'
                : meta.mediaMode === 'github'
                  ? 'Free GitHub WebP commit to /public/images/<folder>/ — client-compressed <=1600px WebP (max 4 MiB).'
                  : 'Local disk save to /public/images/<folder>/ — auto-compressed to WebP (max 4 MiB).'
            }}
          </p>
        </div>
        <div class="upload-dest-row" role="group" aria-label="Target folder">
          <button
            v-for="dest in uploadDestinations"
            :key="dest.value"
            type="button"
            class="folder-pill"
            :class="{ 'folder-pill--active': uploadDestination === dest.value }"
            @click="uploadDestination = dest.value"
          >
            {{ dest.label }}
          </button>
        </div>
      </div>

      <div
        class="upload-drop"
        :class="{ 'upload-drop--dragging': isDragging }"
        role="button"
        tabindex="0"
        aria-label="Choose an image to upload"
        @click="fileInputRef?.click()"
        @keydown.enter="fileInputRef?.click()"
        @keydown.space.prevent="fileInputRef?.click()"
        @dragover.prevent="isDragging = true"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="onDrop"
      >
        <input
          ref="fileInputRef"
          type="file"
          accept="image/webp,image/jpeg,image/png,image/avif"
          class="sr-only-input"
          tabindex="-1"
          aria-hidden="true"
          @change="onFileSelected"
          @click.stop
        />
        <img v-if="previewUrl" :src="previewUrl" alt="Selected upload preview" class="upload-thumb" />
        <div v-else class="upload-hint">
          <AdminIcon name="image" :size="24" />
          <span>Tap or drop a photo here (auto WebP compression, max 4 MiB)</span>
        </div>
      </div>

      <div v-if="compressionSummary" class="compress-pill" role="status">
        ✨ {{ compressionSummary }}
      </div>

      <div v-if="selectedFile" class="upload-controls">
        <label class="upload-name-field">
          <span class="field-caption">SEO filename slug</span>
          <input
            v-model="suggestedName"
            type="text"
            class="media-input"
            dir="ltr"
            placeholder="agadir-sunset-camel-ride"
          />
        </label>
        <button
          type="button"
          class="upload-submit-btn"
          :disabled="uploading"
          @click="uploadAsset"
        >
          <AdminIcon name="upload" :size="16" />
          <span>{{ uploading ? 'Uploading…' : 'Upload Now' }}</span>
        </button>
      </div>

      <p v-if="uploadError" class="upload-error" role="alert">{{ uploadError }}</p>
      <div v-if="lastUploadedUrl" class="upload-success" role="status">
        <span>
          Uploaded: <code dir="ltr">{{ lastUploadedUrl }}</code>
          <span v-if="lastUploadPendingRebuild" class="rebuild-note">
            · Committed to GitHub — public CDN active after Vercel rebuild (~60s)
          </span>
        </span>
        <button type="button" class="copy-chip" @click="copyText(lastUploadedUrl, 'URL copied')">
          Copy URL
        </button>
      </div>
    </div>

    <div class="media-toolbar">
      <div class="media-search-wrap">
        <AdminIcon name="search" :size="16" class="media-search-icon" />
        <input
          v-model="search"
          type="search"
          class="media-search-input"
          dir="auto"
          placeholder="Search images by filename or folder…"
          aria-label="Search media library"
        />
      </div>
      <span class="media-count">{{ filteredItems.length }} assets</span>
      <button type="button" class="refresh-btn" :disabled="loading" @click="loadMedia">
        <AdminIcon name="refresh" :size="16" />
        <span>Refresh</span>
      </button>
    </div>

    <div v-if="loading" class="media-skeleton-grid" aria-busy="true">
      <div v-for="n in 8" :key="n" class="media-skeleton-card"></div>
    </div>

    <div v-else-if="filteredItems.length === 0" class="media-empty admin-glass-panel">
      <AdminIcon name="image" :size="36" />
      <p>No media assets match this folder or filter yet.</p>
    </div>

    <div v-else class="media-cards-grid">
      <article v-for="item in filteredItems" :key="item.url" class="media-asset-card">
        <div class="asset-thumb-wrap">
          <img
            :src="item.previewUrl || item.url"
            :alt="item.filename"
            class="asset-thumb"
            loading="lazy"
          />
          <span
            class="asset-source-pill"
            :class="
              item.pendingRebuild
                ? 'asset-source-pill--pending'
                : item.storage === 'cloudinary' || !item.isLocal
                  ? 'asset-source-pill--cloud'
                  : 'asset-source-pill--local'
            "
          >
            {{ assetBadgeLabel(item) }}
          </span>
        </div>
        <div class="asset-info">
          <strong class="asset-name" dir="ltr" :title="item.filename">{{ item.filename }}</strong>
          <div class="asset-meta-row">
            <span v-if="item.destination" class="asset-folder">{{ item.destination }}</span>
            <span v-if="item.width && item.height" class="asset-dims">{{ item.width }}×{{ item.height }}</span>
          </div>
          <div class="asset-actions">
            <button
              type="button"
              class="asset-btn"
              :aria-label="`Copy URL for ${item.filename}`"
              @click="copyText(item.url, 'URL copied')"
            >
              <AdminIcon name="copy" :size="15" />
              <span>Copy URL</span>
            </button>
            <button
              type="button"
              class="asset-btn asset-btn--gold"
              :aria-label="`Copy Markdown for ${item.filename}`"
              @click="copyText(`![${item.filename}](${item.url})`, 'Markdown copied')"
            >
              <AdminIcon name="file-text" :size="15" />
              <span>MD</span>
            </button>
          </div>
        </div>
      </article>
    </div>

    <Transition name="fade">
      <div v-if="toastText" class="media-toast" role="status">{{ toastText }}</div>
    </Transition>
  </section>
</template>

<script setup lang="ts">
import { useOnlineStatus } from '~/composables/useSafeAsync'
import { CLIENT_MAX_UPLOAD_BYTES, compressImageToWebP } from '~/utils/imageCompress'

type FolderFilter = 'all' | 'experiences' | 'blog' | 'shop'
type UploadFolder = 'experiences' | 'blog' | 'shop'

interface MediaLibraryEntry {
  filename: string
  url: string
  previewUrl?: string
  pendingRebuild?: boolean
  storage?: 'github' | 'local' | 'cloudinary'
  isLocal: boolean
  destination?: UploadFolder
  folder?: string
  width?: number
  height?: number
}

const MAX_UPLOAD_BYTES = CLIENT_MAX_UPLOAD_BYTES

const folderTabs: { value: FolderFilter; label: string }[] = [
  { value: 'all', label: 'All Media' },
  { value: 'experiences', label: 'Experiences' },
  { value: 'blog', label: 'Blog' },
  { value: 'shop', label: 'Shop (Phase 4)' },
]

const uploadDestinations: { value: UploadFolder; label: string }[] = [
  { value: 'experiences', label: 'experiences/ (.webp)' },
  { value: 'blog', label: 'blog/ (.webp)' },
  { value: 'shop', label: 'shop/ (.webp)' },
]

const { isOffline } = useOnlineStatus()

const activeFolder = ref<FolderFilter>('all')
const showUploader = ref(false)
const items = ref<MediaLibraryEntry[]>([])
const loading = ref(false)
const loadError = ref<string | null>(null)
const search = ref('')
const meta = ref<{
  cloudinaryConfigured: boolean
  cloudinaryCloudName?: string
  mediaMode: 'github' | 'cloudinary' | 'local'
  mediaLabel?: string
  storageMode?: string
}>({
  cloudinaryConfigured: false,
  mediaMode: 'local',
})

const uploadDestination = ref<UploadFolder>('experiences')
const selectedFile = ref<File | null>(null)
const previewUrl = ref<string | null>(null)
const suggestedName = ref('')
const compressionSummary = ref<string | null>(null)
const isDragging = ref(false)
const uploading = ref(false)
const uploadError = ref<string | null>(null)
const lastUploadedUrl = ref<string | null>(null)
const lastUploadPendingRebuild = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const pinnedPreviews = new Map<string, string>()

const mediaModeStatusLabel = computed(() => {
  if (meta.value.mediaMode === 'cloudinary') {
    return `Cloudinary (Optional)${meta.value.cloudinaryCloudName ? ` · ${meta.value.cloudinaryCloudName}` : ''}`
  }
  if (meta.value.mediaMode === 'github') {
    return 'GitHub Media (Free WebP)'
  }
  return 'Local Media (public/images)'
})

function assetBadgeLabel(item: MediaLibraryEntry): string {
  if (item.pendingRebuild) return 'Building ~60s'
  if (item.storage === 'github') return 'GitHub'
  if (item.storage === 'cloudinary' || !item.isLocal) return 'Cloudinary'
  return 'Local'
}

const toastText = ref<string | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null

function notify(msg: string): void {
  toastText.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastText.value = null
  }, 2400)
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      notify(label)
      return
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
  notify(label)
}

const filteredItems = computed(() => {
  const q = search.value.trim().toLowerCase()
  return items.value.filter((item) => {
    if (!q) return true
    return `${item.filename} ${item.url} ${item.destination ?? ''}`.toLowerCase().includes(q)
  })
})

async function loadMedia(): Promise<void> {
  loading.value = true
  loadError.value = null
  try {
    const res = await $fetch<{
      success: boolean
      data?: MediaLibraryEntry[]
      meta?: {
        cloudinaryConfigured?: boolean
        cloudinaryCloudName?: string
        mediaMode?: 'github' | 'cloudinary' | 'local'
        mediaLabel?: string
        storageMode?: string
      }
      error?: { message?: string }
    }>('/api/admin/media', { query: { folder: activeFolder.value } })
    const fetched = Array.isArray(res?.data) ? res.data : []
    items.value = fetched.map((entry) => {
      const pinned = pinnedPreviews.get(entry.url)
      return pinned ? { ...entry, previewUrl: pinned, pendingRebuild: true } : entry
    })
    meta.value = {
      cloudinaryConfigured: Boolean(res?.meta?.cloudinaryConfigured),
      cloudinaryCloudName: res?.meta?.cloudinaryCloudName,
      mediaMode: res?.meta?.mediaMode ?? 'local',
      mediaLabel: res?.meta?.mediaLabel,
      storageMode: res?.meta?.storageMode,
    }
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Unable to load media assets.'
  } finally {
    loading.value = false
  }
}

function setFolder(folder: FolderFilter): void {
  if (activeFolder.value === folder) return
  activeFolder.value = folder
  if (folder !== 'all') uploadDestination.value = folder
  void loadMedia()
}

function clearFilePreview(): void {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
}

async function pickFile(file: File | null | undefined): Promise<void> {
  uploadError.value = null
  lastUploadedUrl.value = null
  lastUploadPendingRebuild.value = false
  compressionSummary.value = null
  if (!file) return
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    uploadError.value = 'Only WebP, JPEG, PNG, and AVIF images are accepted (SVG/scripts are blocked).'
    return
  }

  let prepared = file
  try {
    const compressed = await compressImageToWebP(file, { maxWidth: 1600, quality: 0.82 })
    prepared = compressed.file
    compressionSummary.value = compressed.summaryLabel
  } catch {
    prepared = file
  }

  if (prepared.size > MAX_UPLOAD_BYTES) {
    uploadError.value = 'Image still exceeds the 4 MiB upload limit after compression.'
    compressionSummary.value = null
    return
  }
  clearFilePreview()
  selectedFile.value = prepared
  previewUrl.value = URL.createObjectURL(prepared)
  suggestedName.value = prepared.name.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
}

function onFileSelected(e: Event): void {
  const input = e.target as HTMLInputElement | null
  pickFile(input?.files?.[0])
  if (input) input.value = ''
}

function onDrop(e: DragEvent): void {
  isDragging.value = false
  pickFile(e.dataTransfer?.files?.[0])
}

async function uploadAsset(): Promise<void> {
  if (!selectedFile.value || uploading.value) return
  uploading.value = true
  uploadError.value = null
  try {
    const fileToSend = selectedFile.value
    const instantLocalPreview = URL.createObjectURL(fileToSend)
    const form = new FormData()
    form.append('file', fileToSend, fileToSend.name)
    form.append('destination', uploadDestination.value)
    if (suggestedName.value.trim()) form.append('filename', suggestedName.value.trim())

    const res = await $fetch<{
      success: boolean
      url?: string
      previewUrl?: string
      pendingRebuild?: boolean
      error?: { message?: string }
    }>('/api/admin/upload', { method: 'POST', body: form })

    if (!res?.success || !res.url) {
      URL.revokeObjectURL(instantLocalPreview)
      throw new Error(res?.error?.message || 'Upload failed.')
    }
    pinnedPreviews.set(res.url, instantLocalPreview)
    lastUploadedUrl.value = res.url
    lastUploadPendingRebuild.value = Boolean(res.pendingRebuild)
    clearFilePreview()
    selectedFile.value = null
    suggestedName.value = ''
    compressionSummary.value = null
    notify('Asset uploaded')
    await loadMedia()
  } catch (err: unknown) {
    const wrapped = err as { data?: { error?: { message?: string } }; message?: string }
    uploadError.value = wrapped?.data?.error?.message || wrapped?.message || 'Upload failed.'
  } finally {
    uploading.value = false
  }
}

onMounted(() => {
  void loadMedia()
})

onBeforeUnmount(() => {
  clearFilePreview()
  for (const objUrl of pinnedPreviews.values()) {
    try {
      URL.revokeObjectURL(objUrl)
    } catch {
      // ignore
    }
  }
  pinnedPreviews.clear()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<style scoped>
.media-hub {
  max-width: 1180px;
  width: 100%;
  margin: 0 auto;
  padding: 1rem 1.25rem 2.5rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.compress-pill {
  align-self: flex-start;
  padding: 0.35rem 0.8rem;
  border-radius: 60px;
  border: 1px solid rgba(52, 211, 153, 0.45);
  background: rgba(52, 211, 153, 0.12);
  color: #a7f3d0;
  font-size: 0.78rem;
  font-weight: 600;
}

.rebuild-note {
  color: #fde68a;
  font-size: 0.76rem;
}

.asset-source-pill--pending {
  border-color: rgba(251, 191, 36, 0.65);
  color: #fde68a;
  background: rgba(60, 42, 5, 0.9);
}

.media-hub-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.media-folders {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.folder-pill {
  min-height: 44px;
  padding: 0.45rem 0.95rem;
  border-radius: 60px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease;
}

.folder-pill--active {
  border-color: rgba(201, 168, 124, 0.65);
  background: rgba(201, 168, 124, 0.18);
  color: var(--accent);
}

.media-meta-pills {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.mode-badge {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.9rem;
  border-radius: 60px;
  font-size: 0.78rem;
  font-weight: 600;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
}

.mode-badge--cloud {
  border-color: rgba(52, 211, 153, 0.45);
  background: rgba(52, 211, 153, 0.1);
  color: #a7f3d0;
}

.upload-toggle-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 1.15rem;
  border-radius: 60px;
  border: 1px solid rgba(201, 168, 124, 0.55);
  background: linear-gradient(135deg, #e8c88a, #c9a87c);
  color: #0a0e1a;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}

.admin-glass-panel {
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02)),
    rgba(10, 14, 26, 0.6);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  padding: 1.15rem;
}

.upload-panel {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.upload-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.upload-panel-title {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.05rem;
  color: var(--text-primary);
}

.upload-panel-sub {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.upload-dest-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.upload-drop {
  min-height: 120px;
  border: 1.5px dashed rgba(201, 168, 124, 0.45);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.2);
}

.upload-drop--dragging {
  border-color: var(--accent);
  background: rgba(201, 168, 124, 0.1);
}

.sr-only-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.upload-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  color: var(--text-secondary);
  font-size: 0.86rem;
  text-align: center;
}

.upload-thumb {
  max-height: 160px;
  border-radius: 10px;
  object-fit: contain;
}

.upload-controls {
  display: flex;
  gap: 0.75rem;
  align-items: flex-end;
  flex-wrap: wrap;
}

.upload-name-field {
  flex: 1 1 240px;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.field-caption {
  font-size: 0.74rem;
  color: var(--text-secondary);
}

.media-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--glass-border);
  background: rgba(0, 0, 0, 0.3);
  color: var(--text-primary);
  font-size: 0.88rem;
}

.upload-submit-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1.25rem;
  border-radius: 60px;
  border: none;
  background: linear-gradient(135deg, #e8c88a, #c9a87c);
  color: #0a0e1a;
  font-weight: 700;
  cursor: pointer;
}

.upload-error {
  margin: 0;
  color: #fca5a5;
  font-size: 0.84rem;
}

.upload-success {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(52, 211, 153, 0.45);
  background: rgba(6, 40, 28, 0.7);
  color: #a7f3d0;
  font-size: 0.8rem;
  word-break: break-all;
}

.copy-chip {
  min-height: 38px;
  padding: 0.3rem 0.75rem;
  border-radius: 60px;
  border: 1px solid rgba(52, 211, 153, 0.5);
  background: rgba(255, 255, 255, 0.08);
  color: #ecfdf5;
  font-weight: 600;
  cursor: pointer;
}

.media-toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.media-search-wrap {
  position: relative;
  flex: 1 1 260px;
}

.media-search-icon {
  position: absolute;
  left: 0.85rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-secondary);
  pointer-events: none;
}

.media-search-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 0.55rem 0.9rem 0.55rem 2.4rem;
  border-radius: 12px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
  font-size: 0.88rem;
}

.media-count {
  font-size: 0.82rem;
  color: var(--text-secondary);
}

.refresh-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.95rem;
  border-radius: 12px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.media-cards-grid,
.media-skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1rem;
}

.media-skeleton-card {
  height: 220px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
}

.media-asset-card {
  border-radius: 14px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.04);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.asset-thumb-wrap {
  position: relative;
  aspect-ratio: 16 / 10;
  background: rgba(0, 0, 0, 0.35);
}

.asset-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.asset-source-pill {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  padding: 0.15rem 0.5rem;
  border-radius: 60px;
  font-size: 0.68rem;
  font-weight: 700;
  background: rgba(10, 14, 26, 0.78);
  color: var(--text-secondary);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.asset-source-pill--cloud {
  color: #a7f3d0;
  border-color: rgba(52, 211, 153, 0.45);
}

.asset-info {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  flex: 1 1 auto;
}

.asset-name {
  font-size: 0.82rem;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.asset-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: var(--text-secondary);
}

.asset-folder {
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--accent);
}

.asset-actions {
  display: flex;
  gap: 0.45rem;
  margin-top: auto;
}

.asset-btn {
  flex: 1 1 0;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  padding: 0.4rem 0.5rem;
  border-radius: 10px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.asset-btn--gold {
  border-color: rgba(201, 168, 124, 0.45);
  color: var(--accent);
}

.media-empty {
  text-align: center;
  padding: 3rem 1.25rem;
  color: var(--text-secondary);
}

.media-toast {
  position: fixed;
  bottom: calc(1.25rem + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%);
  padding: 0.6rem 1.2rem;
  border-radius: 60px;
  background: rgba(6, 40, 28, 0.94);
  border: 1px solid rgba(52, 211, 153, 0.55);
  color: #a7f3d0;
  font-size: 0.84rem;
  z-index: 60;
}

@media (max-width: 767px) {
  .media-hub {
    padding: 0.85rem 0.85rem 2rem;
  }

  .media-cards-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }
}

@media (max-width: 420px) {
  .media-cards-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

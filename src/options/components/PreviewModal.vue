<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { formatBytes, type CloudFileRecord } from '../../shared/types';
import LoadingSpinner from '../../shared/LoadingSpinner.vue';
import ToolbarIconButton from './ToolbarIconButton.vue';

const ExcelEditorPane = defineAsyncComponent(() => import('./ExcelEditorPane.vue'));
const WordEditorPane = defineAsyncComponent(() => import('./WordEditorPane.vue'));
const MarkdownPane = defineAsyncComponent(() => import('./MarkdownPane.vue'));
const TextEditorPane = defineAsyncComponent(() => import('./TextEditorPane.vue'));

const props = defineProps<{
  file: CloudFileRecord | null;
  blob: Blob | null;
  loading: boolean;
  saving?: boolean;
  error: string | null;
  hasPrev?: boolean;
  hasNext?: boolean;
  navIndex?: number;
  navTotal?: number;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'prev'): void;
  (e: 'next'): void;
  (e: 'download', file: CloudFileRecord): void;
  (e: 'save-edited', payload: { file: CloudFileRecord; blob: Blob; mimeType: string }): void;
}>();

const objectUrl = ref<string | null>(null);
const textContent = ref<string>('');
const editorError = ref<string | null>(null);
const dirty = ref(false);
const isFullscreen = ref(false);
const excelPaneRef = ref<{ exportBlob: () => { blob: Blob; mimeType: string } } | null>(null);
const wordPaneRef = ref<{
  exportBlob: () => Promise<{ blob: Blob; mimeType: string }>;
} | null>(null);
const markdownPaneRef = ref<{ exportBlob: () => { blob: Blob; mimeType: string } } | null>(null);
const textPaneRef = ref<{ exportBlob: () => { blob: Blob; mimeType: string } } | null>(null);

// Image zoom & pan state
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;
const zoomScale = ref(1);
const panX = ref(0);
const panY = ref(0);
const isDragging = ref(false);
let dragStartX = 0;
let dragStartY = 0;
let panStartX = 0;
let panStartY = 0;
let activePointerId: number | null = null;

function resetZoom() {
  zoomScale.value = 1;
  panX.value = 0;
  panY.value = 0;
  isDragging.value = false;
  activePointerId = null;
}

function clampZoom(next: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
}

function zoomIn() {
  zoomScale.value = clampZoom(zoomScale.value + 0.25);
}

function zoomOut() {
  zoomScale.value = clampZoom(zoomScale.value - 0.25);
  if (zoomScale.value <= 1) {
    panX.value = 0;
    panY.value = 0;
  }
}

function handleImageWheel(ev: WheelEvent) {
  const delta = ev.deltaY < 0 ? 0.2 : -0.2;
  const next = clampZoom(zoomScale.value + delta);
  zoomScale.value = next;
  if (next <= 1) {
    panX.value = 0;
    panY.value = 0;
  }
}

function toggleDoubleClickZoom() {
  if (zoomScale.value > 1.05) {
    resetZoom();
  } else {
    zoomScale.value = 2;
  }
}

function handlePointerDown(ev: PointerEvent) {
  if (ev.button !== 0) return;
  const target = ev.currentTarget as HTMLElement | null;
  if (!target) return;
  activePointerId = ev.pointerId;
  isDragging.value = true;
  dragStartX = ev.clientX;
  dragStartY = ev.clientY;
  panStartX = panX.value;
  panStartY = panY.value;
  target.setPointerCapture?.(ev.pointerId);
}

function handlePointerMove(ev: PointerEvent) {
  if (!isDragging.value || activePointerId !== ev.pointerId) return;
  panX.value = panStartX + (ev.clientX - dragStartX);
  panY.value = panStartY + (ev.clientY - dragStartY);
}

function handlePointerUp(ev: PointerEvent) {
  if (activePointerId !== ev.pointerId) return;
  const target = ev.currentTarget as HTMLElement | null;
  target?.releasePointerCapture?.(ev.pointerId);
  isDragging.value = false;
  activePointerId = null;
}

const imageTransformStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${zoomScale.value})`,
  cursor: isDragging.value ? 'grabbing' : 'grab'
}));

const zoomPercent = computed(() => `${Math.round(zoomScale.value * 100)}%`);

function revokeCurrentUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = null;
  }
}

const lowerName = computed(() => (props.file?.name || '').toLowerCase());
const lowerMime = computed(() => (props.file?.mimeType || '').toLowerCase());

const isExcel = computed(
  () =>
    /\.(xlsx|xls|csv)$/i.test(lowerName.value) ||
    lowerMime.value.includes('spreadsheet') ||
    lowerMime.value.includes('ms-excel') ||
    lowerMime.value === 'text/csv'
);

const isWord = computed(
  () =>
    /\.(docx|doc)$/i.test(lowerName.value) ||
    lowerMime.value.includes('wordprocessingml') ||
    lowerMime.value === 'application/msword'
);

const isMarkdown = computed(
  () => /\.(md|markdown)$/i.test(lowerName.value) || lowerMime.value === 'text/markdown'
);

const isPlainText = computed(
  () =>
    !isExcel.value &&
    !isWord.value &&
    !isMarkdown.value &&
    !isPdf.value &&
    (lowerMime.value.startsWith('text/') ||
      lowerMime.value.includes('json') ||
      lowerMime.value.includes('xml') ||
      /\.(txt|log|json|xml|yaml|yml|ini|conf)$/i.test(lowerName.value))
);

const isLegacyDoc = computed(() => lowerName.value.endsWith('.doc'));
const isEditableOffice = computed(
  () =>
    isExcel.value ||
    isMarkdown.value ||
    isPlainText.value ||
    (isWord.value && !isLegacyDoc.value)
);

const isImage = computed(() => props.file?.category === 'image');
const isVideo = computed(() => props.file?.category === 'video');
const isAudio = computed(() => props.file?.category === 'audio');
const isPdf = computed(
  () => lowerMime.value.includes('pdf') || lowerName.value.endsWith('.pdf')
);

watch(
  () => props.file?.id,
  () => {
    resetZoom();
    if (!props.file) {
      isFullscreen.value = false;
    }
  }
);

watch(
  () => props.blob,
  async (nextBlob) => {
    revokeCurrentUrl();
    resetZoom();
    textContent.value = '';
    editorError.value = null;
    dirty.value = false;
    if (!nextBlob) return;
    objectUrl.value = URL.createObjectURL(nextBlob);
  },
  { immediate: true }
);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function handleKeydown(ev: KeyboardEvent) {
  if (!props.file) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    emit('close');
    return;
  }
  if (isTypingTarget(ev.target)) return;
  if (!isImage.value) return;

  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
    if (props.hasPrev) {
      ev.preventDefault();
      emit('prev');
    }
  } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
    if (props.hasNext) {
      ev.preventDefault();
      emit('next');
    }
  } else if (ev.key === '+' || ev.key === '=') {
    ev.preventDefault();
    zoomIn();
  } else if (ev.key === '-' || ev.key === '_') {
    ev.preventDefault();
    zoomOut();
  } else if (ev.key === '0') {
    ev.preventDefault();
    resetZoom();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  revokeCurrentUrl();
});

async function handleSaveClick() {
  if (!props.file || props.saving) return;
  editorError.value = null;
  try {
    if (isExcel.value && excelPaneRef.value) {
      const { blob, mimeType } = excelPaneRef.value.exportBlob();
      emit('save-edited', { file: props.file, blob, mimeType });
      dirty.value = false;
      return;
    }
    if (isWord.value && wordPaneRef.value) {
      const { blob, mimeType } = await wordPaneRef.value.exportBlob();
      emit('save-edited', { file: props.file, blob, mimeType });
      dirty.value = false;
      return;
    }
    if (isMarkdown.value && markdownPaneRef.value) {
      const { blob, mimeType } = markdownPaneRef.value.exportBlob();
      emit('save-edited', { file: props.file, blob, mimeType });
      dirty.value = false;
      return;
    }
    if (isPlainText.value && textPaneRef.value) {
      const { blob, mimeType } = textPaneRef.value.exportBlob();
      emit('save-edited', { file: props.file, blob, mimeType });
      dirty.value = false;
    }
  } catch (err) {
    editorError.value = err instanceof Error ? err.message : t.exportFailed;
  }
}
</script>

<template>
  <div v-if="file" class="modal-mask" @click.self="emit('close')">
    <div
      class="modal-card preview-card"
      :class="{
        'preview-office': isExcel || isWord || isMarkdown || isPlainText || isPdf,
        'preview-fullscreen': isFullscreen
      }"
    >
      <div class="modal-header">
        <div class="h-row preview-title-wrap">
          <h3 class="modal-title preview-name" :title="file.name">{{ file.name }}</h3>
          <span class="meta-badge">{{ formatBytes(file.size) }}</span>
          <span v-if="isImage && navTotal && navTotal > 0" class="meta-badge">
            {{ (navIndex ?? 0) + 1 }} / {{ navTotal }}
          </span>
          <span v-if="dirty" class="meta-badge meta-dirty">{{ t.unsaved }}</span>
        </div>
        <div class="h-row">
          <ToolbarIconButton
            v-if="isEditableOffice && blob && !loading"
            icon="save"
            :label="saving ? t.saving : t.save"
            :disabled="saving || !dirty"
            @click="handleSaveClick"
          />
          <ToolbarIconButton
            icon="download"
            :label="t.downloadLocal"
            @click="emit('download', file)"
          />
          <ToolbarIconButton
            :icon="isFullscreen ? 'exitFullscreen' : 'fullscreen'"
            :label="isFullscreen ? t.restore : t.fullscreen"
            @click="isFullscreen = !isFullscreen"
          />
          <ToolbarIconButton icon="close" :label="t.close" @click="emit('close')" />
        </div>
      </div>

      <div v-if="editorError" class="editor-error-bar">{{ editorError }}</div>

      <div class="preview-body" :class="{ 'preview-body-image': isImage }">
        <button
          v-if="isImage && (hasPrev || hasNext)"
          type="button"
          class="nav-arrow nav-arrow-prev"
          :disabled="!hasPrev"
          :aria-label="t.previous"
          :title="t.previousKeys"
          @click="emit('prev')"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        <div v-if="loading" class="preview-state">
          <LoadingSpinner :label="t.loading" />
        </div>
        <div v-else-if="error" class="preview-state preview-error">{{ error }}</div>
        <template v-else-if="objectUrl && blob">
          <ExcelEditorPane
            v-if="isExcel"
            ref="excelPaneRef"
            :blob="blob"
            :filename="file.name"
            @dirty="dirty = true"
            @error="(msg) => (editorError = msg)"
          />
          <WordEditorPane
            v-else-if="isWord"
            ref="wordPaneRef"
            :blob="blob"
            :filename="file.name"
            @dirty="dirty = true"
            @error="(msg) => (editorError = msg)"
          />
          <MarkdownPane
            v-else-if="isMarkdown"
            ref="markdownPaneRef"
            :blob="blob"
            :filename="file.name"
            @dirty="dirty = true"
            @error="(msg) => (editorError = msg)"
          />
          <TextEditorPane
            v-else-if="isPlainText"
            ref="textPaneRef"
            :blob="blob"
            :filename="file.name"
            @dirty="dirty = true"
            @error="(msg) => (editorError = msg)"
          />
          <div
            v-else-if="isImage"
            class="image-stage"
            @wheel.prevent="handleImageWheel"
            @dblclick="toggleDoubleClickZoom"
          >
            <img
              :src="objectUrl"
              :alt="file.name"
              draggable="false"
              class="preview-media preview-image"
              :class="{ 'is-dragging': isDragging }"
              :style="imageTransformStyle"
              @pointerdown="handlePointerDown"
              @pointermove="handlePointerMove"
              @pointerup="handlePointerUp"
              @pointercancel="handlePointerUp"
            />
            <div class="zoom-bar h-row" @dblclick.stop>
              <ToolbarIconButton icon="zoomOut" :label="t.zoomOut" tip-placement="top" @click="zoomOut" />
              <span class="ctl-label zoom-percent">{{ zoomPercent }}</span>
              <ToolbarIconButton icon="zoomIn" :label="t.zoomIn" tip-placement="top" @click="zoomIn" />
              <ToolbarIconButton icon="zoomReset" :label="t.resetZoom" tip-placement="top" @click="resetZoom" />
            </div>
          </div>
          <video v-else-if="isVideo" :src="objectUrl" controls class="preview-media" />
          <audio v-else-if="isAudio" :src="objectUrl" controls class="preview-audio" />
          <iframe v-else-if="isPdf" :src="objectUrl" class="preview-frame" :title="t.pdf" />
          <pre v-else-if="textContent" class="preview-text">{{ textContent }}</pre>
          <div v-else class="preview-state">
            {{ t.unsupported }}
          </div>
        </template>

        <button
          v-if="isImage && (hasPrev || hasNext)"
          type="button"
          class="nav-arrow nav-arrow-next"
          :disabled="!hasNext"
          :aria-label="t.next"
          :title="t.nextKeys"
          @click="emit('next')"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-card {
  width: 820px;
  max-width: 94vw;
  max-height: 90vh;
}

.preview-card.preview-office {
  width: min(1120px, 94vw);
  height: 86vh;
}

.preview-card.preview-fullscreen {
  width: 100vw;
  max-width: 100vw;
  height: 100vh;
  max-height: 100vh;
  border-radius: 0;
}

.preview-card.preview-fullscreen .preview-body {
  max-height: none;
}

.preview-card.preview-fullscreen .preview-media {
  max-height: calc(100vh - 100px);
}

.preview-card.preview-fullscreen .preview-frame {
  height: 100%;
}

.preview-title-wrap {
  min-width: 0;
  flex: 1;
  margin-right: 10px;
}

.preview-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta-badge {
  background: #f3f4f6;
  color: #4b5563;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  flex-shrink: 0;
  margin-right: 10px;
}

.meta-badge:last-child {
  margin-right: 0;
}

.meta-dirty {
  background: #fef3c7;
  color: #b45309;
}

.editor-error-bar {
  margin-bottom: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #be123c;
  font-size: 12px;
}

.preview-body {
  position: relative;
  flex: 1;
  min-height: 360px;
  height: 68vh;
  max-height: 76vh;
  overflow: auto;
  display: flex;
  align-items: stretch;
  justify-content: center;
  background: #f8fafc;
  border-radius: 8px;
  padding: 10px;
}

.preview-body.preview-body-image {
  overflow: hidden;
  align-items: center;
}

.image-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  touch-action: none;
}

.preview-media {
  max-width: 100%;
  max-height: 68vh;
  align-self: center;
  border-radius: 6px;
}

.preview-image {
  transition: transform 0.08s ease-out;
  transform-origin: center center;
  will-change: transform;
}

.preview-image.is-dragging {
  transition: none;
}

.nav-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 15;
  width: 36px;
  height: 48px;
  border-radius: 8px;
  border: 1px solid rgba(209, 213, 219, 0.9);
  background: rgba(255, 255, 255, 0.88);
  color: #1f2937;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
  transition: background-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

.nav-arrow:hover:not(:disabled) {
  background: #ffffff;
  color: #06a7ff;
  border-color: #06a7ff;
}

.nav-arrow:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.nav-arrow-prev {
  left: 12px;
}

.nav-arrow-next {
  right: 12px;
}

.zoom-bar {
  position: absolute;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 15;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 5px 10px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.12);
}

.zoom-btn {
  padding: 0 8px;
  min-width: 30px;
}

.zoom-percent {
  min-width: 44px;
  justify-content: center;
  font-weight: 600;
  color: #111827;
}

.preview-audio {
  width: 100%;
  max-width: 480px;
}

.preview-frame {
  width: 100%;
  height: 68vh;
  border: none;
  background: #ffffff;
}

.preview-text {
  width: 100%;
  max-height: 68vh;
  overflow: auto;
  margin: 0;
  padding: 10px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-all;
}

.preview-state {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  color: #4b5563;
  padding: 20px;
  text-align: center;
}

.preview-error {
  color: #e11d48;
}
</style>

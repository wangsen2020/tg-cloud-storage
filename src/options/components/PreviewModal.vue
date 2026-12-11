<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue';
import { formatBytes, type CloudFileRecord } from '../../shared/types';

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
}>();

const emit = defineEmits<{
  (e: 'close'): void;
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
    isFullscreen.value = false;
  }
);

watch(
  () => props.blob,
  async (nextBlob) => {
    revokeCurrentUrl();
    textContent.value = '';
    editorError.value = null;
    dirty.value = false;
    if (!nextBlob) return;
    objectUrl.value = URL.createObjectURL(nextBlob);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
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
    editorError.value = err instanceof Error ? err.message : '导出文档失败';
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
          <span v-if="dirty" class="meta-badge meta-dirty">未保存修改</span>
        </div>
        <div class="h-row">
          <button
            v-if="isEditableOffice && blob && !loading"
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="saving || !dirty"
            @click="handleSaveClick"
          >
            {{ saving ? '正在保存...' : '保存回云盘' }}
          </button>
          <button
            type="button"
            class="ctl-btn"
            :class="{ 'ctl-btn-primary': !isEditableOffice }"
            @click="emit('download', file)"
          >
            下载到本地
          </button>
          <button
            type="button"
            class="ctl-btn"
            @click="isFullscreen = !isFullscreen"
          >
            {{ isFullscreen ? '还原窗口' : '全屏查看' }}
          </button>
          <button type="button" class="ctl-btn" @click="emit('close')">关闭</button>
        </div>
      </div>

      <div v-if="editorError" class="editor-error-bar">{{ editorError }}</div>

      <div class="preview-body">
        <div v-if="loading" class="preview-state">正在从 Telegram 拉取并合并分片...</div>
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
          <img v-else-if="isImage" :src="objectUrl" :alt="file.name" class="preview-media" />
          <video v-else-if="isVideo" :src="objectUrl" controls class="preview-media" />
          <audio v-else-if="isAudio" :src="objectUrl" controls class="preview-audio" />
          <iframe v-else-if="isPdf" :src="objectUrl" class="preview-frame" title="PDF 预览" />
          <pre v-else-if="textContent" class="preview-text">{{ textContent }}</pre>
          <div v-else class="preview-state">
            当前文件格式暂不支持浏览器内嵌预览，请点击右上角“下载到本地”。
          </div>
        </template>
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

.preview-media {
  max-width: 100%;
  max-height: 68vh;
  align-self: center;
  border-radius: 6px;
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
  color: #4b5563;
  padding: 20px;
  text-align: center;
}

.preview-error {
  color: #e11d48;
}
</style>

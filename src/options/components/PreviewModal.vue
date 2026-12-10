<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { formatBytes, type CloudFileRecord } from '../../shared/types';

const props = defineProps<{
  file: CloudFileRecord | null;
  blob: Blob | null;
  loading: boolean;
  error: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'download', file: CloudFileRecord): void;
}>();

const objectUrl = ref<string | null>(null);
const textContent = ref<string>('');

function revokeCurrentUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = null;
  }
}

watch(
  () => props.blob,
  async (nextBlob) => {
    revokeCurrentUrl();
    textContent.value = '';
    if (!nextBlob) return;
    objectUrl.value = URL.createObjectURL(nextBlob);
    const mime = (props.file?.mimeType || nextBlob.type || '').toLowerCase();
    if (
      mime.startsWith('text/') ||
      mime.includes('json') ||
      props.file?.name.match(/\.(txt|md|json|csv|log)$/i)
    ) {
      const slice = nextBlob.slice(0, 256 * 1024);
      textContent.value = await slice.text();
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  revokeCurrentUrl();
});

const isImage = computed(() => props.file?.category === 'image');
const isVideo = computed(() => props.file?.category === 'video');
const isAudio = computed(() => props.file?.category === 'audio');
const isPdf = computed(
  () =>
    props.file?.mimeType.toLowerCase().includes('pdf') ||
    props.file?.name.toLowerCase().endsWith('.pdf')
);
</script>

<template>
  <div v-if="file" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card preview-card">
      <div class="modal-header">
        <div class="h-row preview-title-wrap">
          <h3 class="modal-title preview-name" :title="file.name">{{ file.name }}</h3>
          <span class="meta-badge">{{ formatBytes(file.size) }}</span>
        </div>
        <div class="h-row">
          <button type="button" class="ctl-btn ctl-btn-primary" @click="emit('download', file)">
            下载到本地
          </button>
          <button type="button" class="ctl-btn" @click="emit('close')">关闭</button>
        </div>
      </div>

      <div class="preview-body">
        <div v-if="loading" class="preview-state">正在从 Telegram 拉取并合并分片...</div>
        <div v-else-if="error" class="preview-state preview-error">{{ error }}</div>
        <template v-else-if="objectUrl">
          <img v-if="isImage" :src="objectUrl" :alt="file.name" class="preview-media" />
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
  max-height: 88vh;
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
}

.preview-body {
  flex: 1;
  min-height: 320px;
  max-height: 70vh;
  overflow: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border-radius: 8px;
  padding: 10px;
}

.preview-media {
  max-width: 100%;
  max-height: 64vh;
  border-radius: 6px;
}

.preview-audio {
  width: 100%;
  max-width: 480px;
}

.preview-frame {
  width: 100%;
  height: 64vh;
  border: none;
  background: #ffffff;
}

.preview-text {
  width: 100%;
  max-height: 64vh;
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

<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { ref, watch } from 'vue';

const props = defineProps<{
  blob: Blob;
  filename: string;
}>();

const emit = defineEmits<{
  (e: 'dirty'): void;
  (e: 'error', msg: string): void;
}>();

const mode = ref<'read' | 'edit'>('read');
const content = ref('');
const truncated = ref(false);
const MAX_EDIT_BYTES = 5 * 1024 * 1024;

async function loadFromBlob(nextBlob: Blob) {
  truncated.value = false;
  try {
    if (nextBlob.size > MAX_EDIT_BYTES) {
      truncated.value = true;
      content.value = await nextBlob.slice(0, 512 * 1024).text();
    } else {
      content.value = await nextBlob.text();
    }
  } catch (err) {
    emit('error', err instanceof Error ? err.message : t.textFailed);
  }
}

function handleInput(ev: Event) {
  content.value = (ev.target as HTMLTextAreaElement).value;
  emit('dirty');
}

function exportBlob(): { blob: Blob; mimeType: string } {
  if (truncated.value) {
    throw new Error(t.tooLarge);
  }
  const lower = props.filename.toLowerCase();
  const mimeType = lower.endsWith('.json')
    ? 'application/json;charset=utf-8'
    : 'text/plain;charset=utf-8';
  return {
    blob: new Blob([content.value], { type: mimeType }),
    mimeType: mimeType.split(';')[0]
  };
}

defineExpose({
  exportBlob
});

watch(
  () => props.blob,
  (nextBlob) => {
    mode.value = 'read';
    void loadFromBlob(nextBlob);
  },
  { immediate: true }
);
</script>

<template>
  <div class="txt-pane">
    <div class="txt-toolbar">
      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'read' }"
          @click="mode = 'read'"
        >
          {{ t.read }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'edit' }"
          :disabled="truncated"
          @click="mode = 'edit'"
        >
          {{ t.edit }}
        </button>
      </div>
      <span class="ctl-label">
        {{ truncated ? t.truncated : t.characters(content.length) }}
      </span>
    </div>

    <pre v-if="mode === 'read'" class="txt-read-host">{{ content }}</pre>

    <textarea
      v-else
      :value="content"
      class="txt-source-editor"
      spellcheck="false"
      @input="handleInput"
    />
  </div>
</template>

<style scoped>
.txt-pane {
  width: 100%;
  height: 100%;
  min-height: 360px;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}

.txt-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
}

.txt-read-host {
  flex: 1;
  overflow: auto;
  margin: 0;
  padding: 14px 16px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #0f172a;
  white-space: pre-wrap;
  word-break: break-word;
}

.txt-source-editor {
  flex: 1;
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  padding: 14px 16px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #0f172a;
  background: #ffffff;
  box-sizing: border-box;
}
</style>

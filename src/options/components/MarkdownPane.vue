<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { computed, ref, watch } from 'vue';
import { renderSafeMarkdown } from '../utils/markdown';

const props = defineProps<{
  blob: Blob;
  filename: string;
}>();

const emit = defineEmits<{
  (e: 'dirty'): void;
  (e: 'error', msg: string): void;
}>();

const mode = ref<'preview' | 'edit'>('preview');
const sourceText = ref('');

const renderedHtml = computed(() => renderSafeMarkdown(sourceText.value));

async function loadFromBlob(nextBlob: Blob) {
  try {
    sourceText.value = await nextBlob.text();
  } catch (err) {
    emit('error', err instanceof Error ? err.message : t.markdownFailed);
  }
}

function handleInput(ev: Event) {
  sourceText.value = (ev.target as HTMLTextAreaElement).value;
  emit('dirty');
}

function exportBlob(): { blob: Blob; mimeType: string } {
  return {
    blob: new Blob([sourceText.value], { type: 'text/markdown;charset=utf-8' }),
    mimeType: 'text/markdown'
  };
}

defineExpose({
  exportBlob
});

watch(
  () => props.blob,
  (nextBlob) => {
    mode.value = 'preview';
    void loadFromBlob(nextBlob);
  },
  { immediate: true }
);
</script>

<template>
  <div class="md-pane">
    <div class="md-toolbar">
      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'preview' }"
          @click="mode = 'preview'"
        >
          {{ t.rendered }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'edit' }"
          @click="mode = 'edit'"
        >
          {{ t.source }}
        </button>
      </div>
      <span class="ctl-label">{{ t.markdownHint }}</span>
    </div>

    <div v-if="mode === 'preview'" class="md-preview-host" v-html="renderedHtml" />

    <textarea
      v-else
      :value="sourceText"
      class="md-source-editor"
      spellcheck="false"
      @input="handleInput"
    />
  </div>
</template>

<style scoped>
.md-pane {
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

.md-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
}

.md-preview-host {
  flex: 1;
  overflow: auto;
  padding: 18px 24px;
  color: #1f2937;
  font-size: 13px;
  line-height: 1.7;
}

.md-preview-host :deep(h1),
.md-preview-host :deep(h2),
.md-preview-host :deep(h3),
.md-preview-host :deep(h4) {
  margin: 14px 0 8px;
  font-weight: 600;
  color: #0f172a;
}

.md-preview-host :deep(h1) {
  font-size: 20px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e5e7eb;
}

.md-preview-host :deep(h2) {
  font-size: 17px;
  padding-bottom: 4px;
  border-bottom: 1px solid #f1f5f9;
}

.md-preview-host :deep(h3) {
  font-size: 15px;
}

.md-preview-host :deep(p) {
  margin: 0 0 10px;
}

.md-preview-host :deep(ul),
.md-preview-host :deep(ol) {
  margin: 0 0 10px;
  padding-left: 22px;
}

.md-preview-host :deep(blockquote) {
  margin: 10px 0;
  padding: 6px 12px;
  border-left: 3px solid #06a7ff;
  background: #f8fafc;
  color: #475569;
}

.md-preview-host :deep(code) {
  padding: 2px 5px;
  border-radius: 4px;
  background: #f1f5f9;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}

.md-preview-host :deep(pre) {
  margin: 10px 0;
  padding: 12px;
  border-radius: 6px;
  background: #0f172a;
  color: #e2e8f0;
  overflow: auto;
}

.md-preview-host :deep(pre code) {
  padding: 0;
  background: transparent;
  color: inherit;
}

.md-preview-host :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 10px 0;
}

.md-preview-host :deep(th),
.md-preview-host :deep(td) {
  border: 1px solid #cbd5e1;
  padding: 6px 10px;
  text-align: left;
}

.md-preview-host :deep(th) {
  background: #f1f5f9;
  font-weight: 600;
}

.md-preview-host :deep(a) {
  color: #0284c7;
}

.md-source-editor {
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

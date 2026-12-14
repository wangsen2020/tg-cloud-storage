<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { renderAsync } from 'docx-preview';
import mammoth from 'mammoth';
import { Editor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { HtmlToDocxService } from '@packback/html-to-docx';
import { Packer } from 'docx';

const props = defineProps<{
  blob: Blob;
  filename: string;
}>();

const emit = defineEmits<{
  (e: 'dirty'): void;
  (e: 'error', msg: string): void;
}>();

const mode = ref<'read' | 'edit'>('read');
const converting = ref(false);
const readHostRef = ref<HTMLElement | null>(null);
const editor = ref<Editor | null>(null);
const hasEdited = ref(false);

const isLegacyDoc = computed(() => props.filename.toLowerCase().endsWith('.doc'));

function destroyEditor() {
  if (editor.value) {
    editor.value.destroy();
    editor.value = null;
  }
}

async function renderReadPreview(nextBlob: Blob) {
  if (isLegacyDoc.value) return;
  await nextTick();
  if (!readHostRef.value) return;
  readHostRef.value.innerHTML = '';
  try {
    const buf = await nextBlob.arrayBuffer();
    await renderAsync(buf, readHostRef.value, undefined, {
      className: 'tg-docx-preview',
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true
    });
  } catch (err) {
    emit('error', err instanceof Error ? err.message : t.wordFailed);
  }
}

async function enterEditMode() {
  if (isLegacyDoc.value || mode.value === 'edit') return;
  converting.value = true;
  try {
    const buf = await props.blob.arrayBuffer();
    const res = await mammoth.convertToHtml({ arrayBuffer: buf });
    destroyEditor();
    editor.value = new Editor({
      content: res.value || '<p></p>',
      extensions: [
        StarterKit,
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        Image.configure({ inline: true, allowBase64: true })
      ],
      onUpdate: () => {
        if (!hasEdited.value) {
          hasEdited.value = true;
        }
        emit('dirty');
      }
    });
    mode.value = 'edit';
  } catch (err) {
    emit('error', err instanceof Error ? err.message : t.conversionFailed);
  } finally {
    converting.value = false;
  }
}

function switchToReadMode() {
  mode.value = 'read';
  void renderReadPreview(props.blob);
}

async function exportBlob(): Promise<{ blob: Blob; mimeType: string }> {
  if (!editor.value) {
    throw new Error(t.editFirst);
  }
  const htmlContent = editor.value.getHTML();
  const title = props.filename.replace(/\.docx$/i, '') || 'Document';
  const doc = await HtmlToDocxService.convertHtmlToDocument({
    htmlContent,
    documentTitle: title,
    includeHeader: false,
    includeFooter: false
  });
  const blob = await Packer.toBlob(doc);
  return {
    blob,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
}

defineExpose({
  exportBlob
});

onMounted(() => {
  void renderReadPreview(props.blob);
});

watch(
  () => props.blob,
  (nextBlob) => {
    hasEdited.value = false;
    mode.value = 'read';
    destroyEditor();
    void renderReadPreview(nextBlob);
  }
);

onBeforeUnmount(() => {
  destroyEditor();
  if (readHostRef.value) {
    readHostRef.value.innerHTML = '';
  }
});
</script>

<template>
  <div v-if="isLegacyDoc" class="word-legacy-notice">
    {{ t.legacyWord }}
  </div>

  <div v-else class="word-pane">
    <div class="word-toolbar">
      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'read' }"
          @click="switchToReadMode"
        >
          {{ t.original }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': mode === 'edit' }"
          :disabled="converting"
          @click="enterEditMode"
        >
          {{ converting ? t.converting : t.edit }}
        </button>
      </div>

      <div v-if="mode === 'edit' && editor" class="h-row word-format-bar">
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': editor.isActive('bold') }"
          @click="editor.chain().focus().toggleBold().run()"
        >
          {{ t.bold }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': editor.isActive('italic') }"
          @click="editor.chain().focus().toggleItalic().run()"
        >
          {{ t.italic }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': editor.isActive('heading', { level: 1 }) }"
          @click="editor.chain().focus().toggleHeading({ level: 1 }).run()"
        >
          H1
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': editor.isActive('heading', { level: 2 }) }"
          @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
        >
          H2
        </button>
        <button
          type="button"
          class="ctl-btn"
          :class="{ 'ctl-btn-primary': editor.isActive('bulletList') }"
          @click="editor.chain().focus().toggleBulletList().run()"
        >
          {{ t.list }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          @click="editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()"
        >
          {{ t.table }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :disabled="!editor.can().undo()"
          @click="editor.chain().focus().undo().run()"
        >
          {{ t.undo }}
        </button>
        <button
          type="button"
          class="ctl-btn"
          :disabled="!editor.can().redo()"
          @click="editor.chain().focus().redo().run()"
        >
          {{ t.redo }}
        </button>
      </div>
    </div>

    <div v-show="mode === 'read'" ref="readHostRef" class="word-read-host" />

    <div v-if="mode === 'edit' && editor" class="word-edit-host">
      <EditorContent :editor="editor" class="tiptap-wrap" />
    </div>
  </div>
</template>

<style scoped>
.word-legacy-notice {
  padding: 20px;
  color: #4b5563;
  text-align: center;
  font-size: 12px;
}

.word-pane {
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

.word-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
}

.word-format-bar {
  flex-wrap: wrap;
}

.word-read-host {
  flex: 1;
  overflow: auto;
  background: #e5e7eb;
  padding: 10px;
}

.word-read-host :deep(.tg-docx-preview-wrapper) {
  background: transparent;
  padding: 0;
}

.word-edit-host {
  flex: 1;
  overflow: auto;
  padding: 16px 24px;
  background: #ffffff;
}

.tiptap-wrap :deep(.ProseMirror) {
  outline: none;
  min-height: 300px;
  font-size: 13px;
  line-height: 1.65;
  color: #111827;
}

.tiptap-wrap :deep(.ProseMirror table) {
  border-collapse: collapse;
  width: 100%;
  margin: 8px 0;
}

.tiptap-wrap :deep(.ProseMirror th),
.tiptap-wrap :deep(.ProseMirror td) {
  border: 1px solid #cbd5e1;
  padding: 6px 8px;
  vertical-align: top;
}

.tiptap-wrap :deep(.ProseMirror th) {
  background: #f1f5f9;
  font-weight: 600;
}
</style>

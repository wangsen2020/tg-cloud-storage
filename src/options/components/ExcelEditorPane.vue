<script lang="ts">
import Spreadsheet from 'x-data-spreadsheet';
import { uiLocale } from '../../shared/i18n/locale';
import sheetLocales from './spreadsheet-locales.json';

// The library adds a fallback entry on each call. Register once per module.
if (uiLocale === 'id' || uiLocale === 'ru' || uiLocale === 'pt-BR') {
  Spreadsheet.locale(uiLocale, sheetLocales[uiLocale]);
}
</script>

<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import 'x-data-spreadsheet/dist/xspreadsheet.css';
import {
  exportSpreadsheetBlob,
  parseSpreadsheetFile,
  type SpreadsheetSheetData
} from '../utils/excel-bridge';

const props = defineProps<{
  blob: Blob;
  filename: string;
}>();

const emit = defineEmits<{
  (e: 'dirty'): void;
  (e: 'error', msg: string): void;
}>();

const containerRef = ref<HTMLElement | null>(null);
let instance: InstanceType<typeof Spreadsheet> | null = null;
let resizeObserver: ResizeObserver | null = null;

async function initSpreadsheet(nextBlob: Blob) {
  if (!containerRef.value) return;
  try {
    const buf = await nextBlob.arrayBuffer();
    const sheets = await parseSpreadsheetFile(buf, props.filename);

    containerRef.value.innerHTML = '';
    const rect = containerRef.value.getBoundingClientRect();
    const width = Math.max(600, Math.floor(rect.width || 780));
    const height = Math.max(360, Math.floor(rect.height || 520));

    instance = new Spreadsheet(containerRef.value, {
      mode: 'edit',
      showToolbar: true,
      showGrid: true,
      showContextmenu: true,
      showBottomBar: true,
      view: {
        height: () => Math.max(320, containerRef.value?.clientHeight || height),
        width: () => Math.max(500, containerRef.value?.clientWidth || width)
      },
      row: {
        len: 80,
        height: 25
      },
      col: {
        len: 26,
        width: 100,
        indexWidth: 50,
        minWidth: 48
      }
    });

    instance.loadData(sheets as unknown as Record<string, unknown>[]);
    instance.change(() => {
      emit('dirty');
    });
  } catch (err) {
    emit('error', err instanceof Error ? err.message : t.excelFailed);
  }
}

function exportBlob(): { blob: Blob; mimeType: string } {
  if (!instance) {
    throw new Error(t.sheetNotReady);
  }
  const data = instance.getData() as unknown as SpreadsheetSheetData[];
  return exportSpreadsheetBlob(data, props.filename);
}

defineExpose({
  exportBlob
});

onMounted(() => {
  void initSpreadsheet(props.blob);
  if (containerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (instance && typeof (instance as unknown as { reRender?: () => void }).reRender === 'function') {
        (instance as unknown as { reRender: () => void }).reRender();
      }
    });
    resizeObserver.observe(containerRef.value);
  }
});

watch(
  () => props.blob,
  (nextBlob) => {
    void initSpreadsheet(nextBlob);
  }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (containerRef.value) {
    containerRef.value.innerHTML = '';
  }
  instance = null;
});
</script>

<template>
  <div ref="containerRef" class="excel-editor-host" />
</template>

<style scoped>
.excel-editor-host {
  width: 100%;
  height: 100%;
  min-height: 360px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}

.excel-editor-host :deep(.x-spreadsheet) {
  width: 100%;
  height: 100%;
}
</style>

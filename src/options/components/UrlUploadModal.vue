<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { ref } from 'vue';
import { ElInput } from 'element-plus';
import ToolbarIconButton from './ToolbarIconButton.vue';

const props = defineProps<{
  visible: boolean;
  uploading: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'submit', payload: { url: string; filename?: string }): void;
}>();

const urlInput = ref('');
const nameInput = ref('');
const errorMsg = ref('');

function handleSubmit() {
  errorMsg.value = '';
  const trimmed = urlInput.value.trim();
  if (!trimmed) {
    errorMsg.value = t.enterUrl;
    return;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errorMsg.value = t.protocol;
      return;
    }
  } catch {
    errorMsg.value = t.invalidUrl;
    return;
  }
  emit('submit', {
    url: trimmed,
    filename: nameInput.value.trim() || undefined
  });
}
</script>

<template>
  <div v-if="visible" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card url-modal">
      <div class="modal-header">
        <h3 class="modal-title">{{ t.uploadFromUrl }}</h3>
        <ToolbarIconButton icon="close" :label="t.close" @click="emit('close')" />
      </div>

      <div class="form-row">
        <label class="ctl-label form-label" for="url-upload-link">{{ t.url }}</label>
        <el-input
          id="url-upload-link"
          v-model="urlInput"
          clearable
          class="form-control"
          :placeholder="t.urlPlaceholder"
        />
      </div>

      <div class="form-row">
        <label class="ctl-label form-label" for="url-upload-name">{{ t.filename }}</label>
        <el-input
          id="url-upload-name"
          v-model="nameInput"
          clearable
          class="form-control"
          :placeholder="t.optional"
        />
      </div>

      <div v-if="errorMsg" class="err-box">{{ errorMsg }}</div>

      <div class="h-row footer-row">
        <button
          type="button"
          class="ctl-btn ctl-btn-primary"
          :disabled="props.uploading"
          @click="handleSubmit"
        >
          {{ props.uploading ? t.uploading : t.fetchUpload }}
        </button>
        <button type="button" class="ctl-btn" @click="emit('close')">{{ t.cancel }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.url-modal {
  width: 480px;
}

.form-row {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.form-label {
  height: auto;
  white-space: normal;
  width: 96px;
  margin-right: 10px;
}

.form-control {
  flex: 1;
  min-width: 0;
}

.err-box {
  color: #e11d48;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 10px;
}

.footer-row {
  justify-content: flex-end;
}
</style>

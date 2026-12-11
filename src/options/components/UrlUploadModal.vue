<script setup lang="ts">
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
    errorMsg.value = '请输入有效的 http/https 资源链接';
    return;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errorMsg.value = '仅支持 http 或 https 链接';
      return;
    }
  } catch {
    errorMsg.value = '链接格式不正确';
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
        <h3 class="modal-title">通过链接上传到 TG 云盘</h3>
        <ToolbarIconButton icon="close" label="关闭" @click="emit('close')" />
      </div>

      <div class="form-row">
        <label class="ctl-label form-label" for="url-upload-link">资源 URL</label>
        <el-input
          id="url-upload-link"
          v-model="urlInput"
          clearable
          class="form-control"
          placeholder="https://example.com/paper.pdf 或图片/视频直链"
        />
      </div>

      <div class="form-row">
        <label class="ctl-label form-label" for="url-upload-name">自定义文件名</label>
        <el-input
          id="url-upload-name"
          v-model="nameInput"
          clearable
          class="form-control"
          placeholder="可选，留空自动识别"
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
          {{ props.uploading ? '上传中...' : '开始抓取并上传' }}
        </button>
        <button type="button" class="ctl-btn" @click="emit('close')">取消</button>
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

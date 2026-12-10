<script setup lang="ts">
import type { TransferTask } from '../../shared/types';

defineProps<{
  tasks: TransferTask[];
}>();

const emit = defineEmits<{
  (e:'pause'|'resume',id:string):void;
  (e: 'dismiss', id: string): void;
}>();
</script>

<template>
  <div v-if="tasks.length > 0" class="toast-stack">
    <div v-for="task in tasks" :key="task.id" class="toast-card">
      <div class="toast-head">
        <span class="toast-name" :title="task.name">
          {{ task.kind === 'upload' ? '上传' : '下载' }} · {{ task.name }}
        </span>
        <button v-if="task.kind==='upload' && task.status!=='done'" type="button" class="ctl-btn" :title="task.status==='error'?'继续上传':'当前分片完成后暂停'" :aria-label="task.status==='error'?'继续上传':'暂停上传'" @click="emit(task.status==='error'?'resume':'pause',task.id)">{{task.status==='error'?'▶':'Ⅱ'}}</button>
        <button type="button" class="ctl-btn toast-close"  @click="emit('dismiss', task.id)">
          ×
        </button>
      </div>
      <div class="progress-track">
        <div
          class="progress-bar"
          :class="{
            'bar-done': task.status === 'done',
            'bar-error': task.status === 'error'
          }"
          :style="{ width: `${task.status === 'error' ? 100 : task.progress}%` }"
        />
      </div>
      <div class="toast-meta">
        <span v-if="task.status === 'error'" class="meta-err">{{ task.error || '失败' }}</span>
        <span v-else>{{ task.detail || `${task.progress}%` }}</span>
        <span>{{ task.progress }}%</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  right: 10px;
  bottom: 10px;
  width: 320px;
  z-index: 900;
  display: flex;
  flex-direction: column;
}

.toast-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
  padding: 10px;
  margin-bottom: 10px;
}

.toast-card:last-child {
  margin-bottom: 0;
}

.toast-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.toast-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  margin-right: 10px;
}

.toast-close {
  padding: 0 8px;
}

.progress-track {
  height: 6px;
  background: #e5e7eb;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 6px;
}

.progress-bar {
  height: 100%;
  background: #06a7ff;
  transition: width 0.2s ease;
}

.bar-done {
  background: #10b981;
}

.bar-error {
  background: #e11d48;
}

.toast-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #6b7280;
}

.meta-err {
  color: #e11d48;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-right: 10px;
}
</style>

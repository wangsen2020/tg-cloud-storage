<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { onBeforeUnmount, reactive, watch } from 'vue';
import type { TransferTask } from '../../shared/types';

const AUTO_DISMISS_MS = 2800;

const props = defineProps<{
  tasks: TransferTask[];
}>();

const emit = defineEmits<{
  (e: 'pause' | 'resume', id: string): void;
  (e: 'dismiss', id: string): void;
}>();

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const pausedHover = reactive<Record<string, boolean>>({});

function clearTimer(id: string) {
  const handle = timers.get(id);
  if (handle !== undefined) {
    clearTimeout(handle);
    timers.delete(id);
  }
}

function scheduleAutoDismiss(id: string) {
  clearTimer(id);
  const handle = setTimeout(() => {
    timers.delete(id);
    delete pausedHover[id];
    emit('dismiss', id);
  }, AUTO_DISMISS_MS);
  timers.set(id, handle);
}

watch(
  () => props.tasks.map((t) => `${t.id}:${t.status}`),
  () => {
    const activeIds = new Set(props.tasks.map((t) => t.id));
    for (const id of Array.from(timers.keys())) {
      if (!activeIds.has(id)) {
        clearTimer(id);
        delete pausedHover[id];
      }
    }
    for (const task of props.tasks) {
      if (task.status === 'done') {
        if (!timers.has(task.id) && !pausedHover[task.id]) {
          scheduleAutoDismiss(task.id);
        }
      } else {
        clearTimer(task.id);
      }
    }
  },
  { immediate: true }
);

function handleMouseEnter(task: TransferTask) {
  if (task.status !== 'done') return;
  pausedHover[task.id] = true;
  clearTimer(task.id);
}

function handleMouseLeave(task: TransferTask) {
  if (task.status !== 'done') return;
  pausedHover[task.id] = false;
  scheduleAutoDismiss(task.id);
}

onBeforeUnmount(() => {
  for (const id of Array.from(timers.keys())) {
    clearTimer(id);
  }
});
</script>

<template>
  <TransitionGroup name="toast-fade" tag="div" class="toast-stack">
    <div
      v-for="task in tasks"
      :key="task.id"
      class="toast-card"
      :class="{ 'toast-done': task.status === 'done', 'toast-paused': pausedHover[task.id] }"
      @mouseenter="handleMouseEnter(task)"
      @mouseleave="handleMouseLeave(task)"
    >
      <div class="toast-head">
        <span class="toast-name" :title="task.name">
          {{ task.kind === 'upload' ? t.upload : t.download }} · {{ task.name }}
        </span>
        <button
          v-if="task.kind === 'upload' && task.status !== 'done'"
          type="button"
          class="ctl-btn toast-action-btn"
          :title="task.status === 'error' ? t.resume : t.pauseAfter"
          :aria-label="task.status === 'error' ? t.resume : t.pause"
          @click="emit(task.status === 'error' ? 'resume' : 'pause', task.id)"
        >
          {{ task.status === 'error' ? '▶' : 'Ⅱ' }}
        </button>
        <button
          type="button"
          class="ctl-btn toast-close"
          :aria-label="t.dismiss"
          @click="emit('dismiss', task.id)"
        >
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
        <span v-if="task.status === 'error'" class="meta-err">{{ task.error || t.failed }}</span>
        <span v-else>{{ task.detail || `${task.progress}%` }}</span>
        <span>{{ task.progress }}%</span>
      </div>
      <div v-if="task.status === 'done'" class="countdown-track" aria-hidden="true">
        <div class="countdown-fill" />
      </div>
    </div>
  </TransitionGroup>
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
  pointer-events: none;
}

.toast-card {
  position: relative;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
  padding: 10px;
  margin-bottom: 10px;
  pointer-events: auto;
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

.toast-action-btn {
  margin-right: 10px;
  padding: 0 8px;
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

.countdown-track {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: rgba(16, 185, 129, 0.15);
}

.countdown-fill {
  height: 100%;
  width: 100%;
  background: #10b981;
  transform-origin: left center;
  animation: toast-countdown 2.8s linear forwards;
}

.toast-paused .countdown-fill {
  animation-play-state: paused;
}

@keyframes toast-countdown {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.32s ease, transform 0.32s ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>

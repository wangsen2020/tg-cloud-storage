<script setup lang="ts">
import { editorText as t } from '../../shared/i18n/editor';
import { nextTick, onBeforeUnmount, ref } from 'vue';

const props = withDefaults(
  defineProps<{
    src: string;
    title: string;
    label?: string;
  }>(),
  { label: t.viewScreenshot }
);

const triggerRef = ref<HTMLElement | null>(null);
const visible = ref(false);
const pinned = ref(false);
const posStyle = ref<{ left: string; top: string }>({ left: '10px', top: '10px' });

let hideTimer: ReturnType<typeof setTimeout> | null = null;

function clearHideTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function updatePosition() {
  const el = triggerRef.value;
  if (!el || typeof window === 'undefined') return;
  const rect = el.getBoundingClientRect();
  const popWidth = Math.min(540, window.innerWidth - 20);
  const popEstHeight = 360;

  let left = rect.left;
  if (left + popWidth > window.innerWidth - 10) {
    left = window.innerWidth - popWidth - 10;
  }
  left = Math.max(10, left);

  let top = rect.bottom + 8;
  if (top + popEstHeight > window.innerHeight - 10) {
    const above = rect.top - popEstHeight - 8;
    top = above >= 10 ? above : Math.max(10, window.innerHeight - popEstHeight - 10);
  }

  posStyle.value = {
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`
  };
}

async function openPreview() {
  clearHideTimer();
  visible.value = true;
  await nextTick();
  updatePosition();
}

function scheduleClose() {
  if (pinned.value) return;
  clearHideTimer();
  hideTimer = setTimeout(() => {
    visible.value = false;
  }, 140);
}

async function togglePin() {
  if (pinned.value) {
    pinned.value = false;
    visible.value = false;
  } else {
    pinned.value = true;
    await openPreview();
  }
}

function closeNow() {
  clearHideTimer();
  pinned.value = false;
  visible.value = false;
}

onBeforeUnmount(() => {
  clearHideTimer();
});
</script>

<template>
  <span class="shot-tip-anchor">
    <button
      ref="triggerRef"
      type="button"
      class="shot-tip-btn"
      :aria-label="t.viewNamedScreenshot(props.title)"
      @mouseenter="openPreview"
      @mouseleave="scheduleClose"
      @focus="openPreview"
      @blur="scheduleClose"
      @click="togglePin"
    >
      {{ props.label }}
    </button>

    <Teleport to="body">
      <div
        v-if="visible"
        class="shot-popover"
        :style="posStyle"
        @mouseenter="clearHideTimer"
        @mouseleave="scheduleClose"
      >
        <div class="shot-pop-head">
          <span class="shot-pop-title">{{ props.title }}</span>
          <button
            v-if="pinned"
            type="button"
            class="shot-close-btn"
            @click="closeNow"
          >
            {{ t.close }}
          </button>
        </div>
        <img :src="props.src" :alt="props.title" class="shot-pop-img" />
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.shot-tip-anchor {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  margin-left: 6px;
}

.shot-tip-btn {
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid #93c5fd;
  background: #ffffff;
  color: #1d4ed8;
  font-family: inherit;
  font-size: 11px;
  line-height: 20px;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.shot-tip-btn:hover,
.shot-tip-btn:focus-visible {
  background: #eff6ff;
  border-color: #2563eb;
  outline: none;
}

.shot-popover {
  position: fixed;
  width: 540px;
  max-width: calc(100vw - 20px);
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  box-shadow: 0 18px 42px rgba(15, 23, 42, 0.22);
  padding: 10px;
  z-index: 2000;
}

.shot-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.shot-pop-title {
  font-size: 12px;
  font-weight: 600;
  color: #0f172a;
}

.shot-close-btn {
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 11px;
  cursor: pointer;
}

.shot-pop-img {
  display: block;
  width: 100%;
  max-height: 68vh;
  object-fit: contain;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}
</style>

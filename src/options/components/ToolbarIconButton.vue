<script setup lang="ts">
type ToolbarIcon = 'list' | 'grid' | 'first' | 'previous' | 'next';

defineProps<{
  icon: ToolbarIcon;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{ click: [] }>();
const paths: Record<ToolbarIcon, string> = {
  list: 'M8 5h12M8 12h12M8 19h12M4 5h.01M4 12h.01M4 19h.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  first: 'M6 5v14m12-14-7 7 7 7',
  previous: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7'
};
</script>

<template>
  <span class="toolbar-icon">
    <button
      type="button"
      class="ctl-btn icon-button"
      :class="{ 'ctl-btn-active': pressed }"
      :aria-label="label"
      :aria-pressed="icon === 'list' || icon === 'grid' ? pressed : undefined"
      :disabled="disabled"
      @click="emit('click')"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path :d="paths[icon]" />
      </svg>
    </button>
    <span class="toolbar-tip" aria-hidden="true">{{ label }}</span>
  </span>
</template>

<style scoped>
.toolbar-icon { display: inline-flex; position: relative; flex-shrink: 0; }
.icon-button { width: 30px; padding: 0; }
.icon-button:focus-visible { outline: 2px solid #0284c7; outline-offset: 2px; }
.toolbar-tip {
  display: none;
  position: absolute;
  z-index: 20;
  inset-block-start: calc(100% + 5px);
  inset-inline-end: 0;
  padding: 5px 10px;
  border-radius: 6px;
  background: #0f172a;
  color: #fff;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  pointer-events: none;
}
.toolbar-icon:hover .toolbar-tip,
.icon-button:focus-visible + .toolbar-tip { display: block; }
</style>

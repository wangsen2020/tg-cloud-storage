<script setup lang="ts">
type ToolbarIcon =
  | 'list'
  | 'grid'
  | 'first'
  | 'previous'
  | 'next'
  | 'preview'
  | 'download'
  | 'rename'
  | 'delete'
  | 'open'
  | 'move'
  | 'restore'
  | 'purge'
  | 'connected'
  | 'disconnected'
  | 'onboarding'
  | 'guide'
  | 'import'
  | 'settings'
  | 'refresh'
  | 'save'
  | 'fullscreen'
  | 'exitFullscreen'
  | 'close'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'
  | 'moon'
  | 'sun';

defineProps<{
  icon: ToolbarIcon;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  danger?: boolean;
  primary?: boolean;
  success?: boolean;
  warn?: boolean;
  tipPlacement?: 'bottom' | 'top';
}>();

const emit = defineEmits<{ click: [] }>();
const paths: Record<ToolbarIcon, string> = {
  list: 'M8 5h12M8 12h12M8 19h12M4 5h.01M4 12h.01M4 19h.01',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  first: 'M6 5v14m12-14-7 7 7 7',
  previous: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  preview: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  rename: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z',
  delete: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v6M14 11v6',
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
  move: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm7 6h6m-3-3 3 3-3 3',
  restore: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5',
  purge: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11l4 4m0-4-4 4',
  connected: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm-3-10 2 2 4-4',
  disconnected: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm0-13v4m0 4h.01',
  onboarding: 'M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6L12 2Z',
  guide: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z',
  import: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-2.1a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Zm-2 0v-7H7v7M7 3v5h8',
  fullscreen: 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3',
  exitFullscreen: 'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3',
  close: 'M18 6 6 18M6 6l12 12',
  zoomIn: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35M11 8v6M8 11h6',
  zoomOut: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35M8 11h6',
  zoomReset: 'M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2m8-16h2a2 2 0 0 1 2 2v2m-4 12h2a2 2 0 0 0 2-2v-2M9 12h6',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-15v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41'
};
</script>

<template>
  <span class="toolbar-icon">
    <button
      type="button"
      class="ctl-btn icon-button"
      :class="{
        'ctl-btn-active': pressed,
        'ctl-btn-danger': danger,
        'ctl-btn-primary': primary,
        'ctl-btn-success': success,
        'ctl-btn-warn': warn
      }"
      :aria-label="label"
      :aria-pressed="icon === 'list' || icon === 'grid' ? pressed : undefined"
      :disabled="disabled"
      @click="emit('click')"
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path :d="paths[icon]" />
      </svg>
    </button>
    <span class="toolbar-tip" :class="{ 'tip-top': tipPlacement === 'top' }" aria-hidden="true">{{ label }}</span>
  </span>
</template>

<style scoped>
.toolbar-icon {
  display: inline-flex;
  position: relative;
  flex-shrink: 0;
}
.icon-button {
  width: 30px;
  padding: 0;
}
.icon-button.ctl-btn-primary {
  background: var(--tg-surface, #ffffff);
  border-color: var(--tg-border-strong, #d1d5db);
  color: #0284c7;
  font-weight: 500;
}
.icon-button.ctl-btn-primary:hover:not(:disabled) {
  background: var(--tg-hover, #f3f4f6);
  border-color: #0284c7;
}
.ctl-btn-success {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #047857;
}
.ctl-btn-success:hover:not(:disabled) {
  background: #d1fae5;
  border-color: #6ee7b7;
}
.ctl-btn-warn {
  background: #fffbeb;
  border-color: #fde68a;
  color: #b45309;
}
.ctl-btn-warn:hover:not(:disabled) {
  background: #fef3c7;
  border-color: #fcd34d;
}
.icon-button:focus-visible {
  outline: 2px solid #0284c7;
  outline-offset: 2px;
}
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
.toolbar-tip.tip-top {
  inset-block-start: auto;
  inset-block-end: calc(100% + 5px);
}
.toolbar-icon:hover .toolbar-tip,
.icon-button:focus-visible + .toolbar-tip {
  display: block;
}
</style>

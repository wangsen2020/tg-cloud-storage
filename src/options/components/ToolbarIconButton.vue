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
  | 'restore'
  | 'purge';

defineProps<{
  icon: ToolbarIcon;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  danger?: boolean;
  primary?: boolean;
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
  restore: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5',
  purge: 'M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11l4 4m0-4-4 4'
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
        'ctl-btn-primary': primary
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
    <span class="toolbar-tip" aria-hidden="true">{{ label }}</span>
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
.toolbar-icon:hover .toolbar-tip,
.icon-button:focus-visible + .toolbar-tip {
  display: block;
}
</style>

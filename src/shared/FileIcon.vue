<script setup lang="ts">
import type { FileCategory } from './types';

export type IconKind = 'folder' | 'all' | 'trash' | FileCategory;

withDefaults(
  defineProps<{
    kind: IconKind;
    size?: number;
  }>(),
  { size: 18 }
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="file-svg-icon"
    aria-hidden="true"
  >
    <!-- Folder (Baidu Netdisk warm amber) -->
    <template v-if="kind === 'folder'">
      <path
        d="M3 6C3 4.89543 3.89543 4 5 4H9.58579C9.851 4 10.1054 4.10536 10.2929 4.29289L12 6H19C20.1046 6 21 6.89543 21 8V18C21 19.1046 20.1046 20 19 20H5C3.89543 20 3 19.1046 3 18V6Z"
        fill="#FBBF24"
      />
      <path
        d="M3 8.5C3 7.67157 3.67157 7 4.5 7H19.5C20.3284 7 21 7.67157 21 8.5V18C21 19.1046 20.1046 20 19 20H5C3.89543 20 3 19.1046 3 18V8.5Z"
        fill="#F59E0B"
      />
    </template>

    <!-- All Files -->
    <template v-else-if="kind === 'all'">
      <rect x="3" y="4" width="8" height="7" rx="1.5" fill="#06A7FF" />
      <rect x="13" y="4" width="8" height="7" rx="1.5" fill="#38BDF8" />
      <rect x="3" y="13" width="8" height="7" rx="1.5" fill="#38BDF8" />
      <rect x="13" y="13" width="8" height="7" rx="1.5" fill="#06A7FF" />
    </template>

    <!-- Image -->
    <template v-else-if="kind === 'image'">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="#DCFCE7" stroke="#22C55E" stroke-width="1.5" />
      <circle cx="8.5" cy="9.5" r="1.75" fill="#16A34A" />
      <path d="M5 17L9.5 12.5L13 15.5L16 13L19 17H5Z" fill="#22C55E" />
    </template>

    <!-- Document -->
    <template v-else-if="kind === 'document'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#DBEAFE"
        stroke="#2563EB"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#2563EB" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M8 12H15M8 15.5H13" stroke="#1D4ED8" stroke-width="1.5" stroke-linecap="round" />
    </template>

    <!-- Video -->
    <template v-else-if="kind === 'video'">
      <rect x="3" y="5" width="18" height="14" rx="3" fill="#EDE9FE" stroke="#7C3AED" stroke-width="1.5" />
      <path d="M10 9.5L15.5 12L10 14.5V9.5Z" fill="#6D28D9" />
    </template>

    <!-- Audio -->
    <template v-else-if="kind === 'audio'">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="#FAE8FF" stroke="#C026D3" stroke-width="1.5" />
      <path
        d="M14 8V14.5C14 15.6046 13.1046 16.5 12 16.5C10.8954 16.5 10 15.6046 10 14.5C10 13.3954 10.8954 12.5 12 12.5C12.364 12.5 12.7052 12.5973 13 12.7678V9.5L16.5 8.5V13.5"
        stroke="#A21CAF"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Trash -->
    <template v-else-if="kind === 'trash'">
      <path
        d="M5 7H19M9 7V5C9 4.44772 9.44772 4 10 4H14C14.5523 4 15 4.44772 15 5V7M7 7L8 19C8.046 19.552 8.508 20 9.062 20H14.938C15.492 20 15.954 19.552 16 19L17 7"
        stroke="#6B7280"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Other -->
    <template v-else>
      <rect x="4" y="4" width="16" height="16" rx="3" fill="#F3F4F6" stroke="#6B7280" stroke-width="1.5" />
      <path d="M9 9H15M9 12.5H15M9 16H12" stroke="#4B5563" stroke-width="1.5" stroke-linecap="round" />
    </template>
  </svg>
</template>

<style scoped>
.file-svg-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>

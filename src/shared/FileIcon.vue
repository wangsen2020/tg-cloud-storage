<script setup lang="ts">
import { computed } from 'vue';
import { resolveFileIconVariant, type IconKind } from './file-icon';

const props = withDefaults(
  defineProps<{
    kind: IconKind;
    filename?: string;
    mimeType?: string;
    size?: number;
  }>(),
  { size: 18 }
);

const variant = computed(() =>
  resolveFileIconVariant(props.kind, props.filename, props.mimeType)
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
    <!-- Folder (warm amber) -->
    <template v-if="variant === 'folder'">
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
    <template v-else-if="variant === 'all'">
      <rect x="3" y="4" width="8" height="7" rx="1.5" fill="#06A7FF" />
      <rect x="13" y="4" width="8" height="7" rx="1.5" fill="#38BDF8" />
      <rect x="3" y="13" width="8" height="7" rx="1.5" fill="#38BDF8" />
      <rect x="13" y="13" width="8" height="7" rx="1.5" fill="#06A7FF" />
    </template>

    <!-- Image -->
    <template v-else-if="variant === 'image'">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="#DCFCE7" stroke="#22C55E" stroke-width="1.5" />
      <circle cx="8.5" cy="9.5" r="1.75" fill="#16A34A" />
      <path d="M5 17L9.5 12.5L13 15.5L16 13L19 17H5Z" fill="#22C55E" />
    </template>

    <!-- Excel / Spreadsheet (Green) -->
    <template v-else-if="variant === 'excel'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#DCFCE7"
        stroke="#16A34A"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#16A34A" stroke-width="1.5" stroke-linejoin="round" />
      <rect x="7" y="10.5" width="9" height="7" rx="1" stroke="#15803D" stroke-width="1.3" fill="#FFFFFF" />
      <path d="M7 14H16M11.5 10.5V17.5" stroke="#15803D" stroke-width="1.2" />
    </template>

    <!-- Word (Blue W) -->
    <template v-else-if="variant === 'word'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#DBEAFE"
        stroke="#2563EB"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#2563EB" stroke-width="1.5" stroke-linejoin="round" />
      <path
        d="M7.5 11.5L9 17L11.5 12.5L14 17L15.5 11.5"
        stroke="#1D4ED8"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- PDF (Red) -->
    <template v-else-if="variant === 'pdf'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#FEE2E2"
        stroke="#DC2626"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#DC2626" stroke-width="1.5" stroke-linejoin="round" />
      <rect x="6.5" y="11" width="10" height="6" rx="1.5" fill="#DC2626" />
      <path
        d="M8.5 15.2V12.8H9.6C10.1 12.8 10.4 13.1 10.4 13.5C10.4 13.9 10.1 14.2 9.6 14.2H8.5M11.8 12.8H12.7C13.3 12.8 13.7 13.2 13.7 14C13.7 14.8 13.3 15.2 12.7 15.2H11.8V12.8Z"
        stroke="#FFFFFF"
        stroke-width="1.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Markdown (Purple M↓) -->
    <template v-else-if="variant === 'markdown'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#EDE9FE"
        stroke="#7C3AED"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#7C3AED" stroke-width="1.5" stroke-linejoin="round" />
      <path
        d="M7 16.5V11.5L9.5 14L12 11.5V16.5M15.5 11.5V16.5M14 15L15.5 16.5L17 15"
        stroke="#6D28D9"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>

    <!-- Plain Text / JSON / Log (Teal) -->
    <template v-else-if="variant === 'text'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#CCFBF1"
        stroke="#0D9488"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#0D9488" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M8 11.5H15M8 14.5H15M8 17.5H12" stroke="#0F766E" stroke-width="1.5" stroke-linecap="round" />
    </template>

    <!-- PPT / Slides (Orange) -->
    <template v-else-if="variant === 'ppt'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#FFEDD5"
        stroke="#EA580C"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#EA580C" stroke-width="1.5" stroke-linejoin="round" />
      <rect x="7.5" y="11" width="8" height="6" rx="1" stroke="#C2410C" stroke-width="1.4" fill="#FFFFFF" />
    </template>

    <!-- Archive (Amber) -->
    <template v-else-if="variant === 'archive'">
      <path
        d="M6 3H14.5L19 7.5V19C19 20.1046 18.1046 21 17 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"
        fill="#FEF3C7"
        stroke="#D97706"
        stroke-width="1.5"
      />
      <path d="M14 3V8H19" stroke="#D97706" stroke-width="1.5" stroke-linejoin="round" />
      <path d="M10 9H12M10 11.5H12M10 14H12M9.5 16.5H12.5V18.5H9.5V16.5Z" stroke="#B45309" stroke-width="1.4" stroke-linecap="round" />
    </template>

    <!-- Generic Document -->
    <template v-else-if="variant === 'document'">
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
    <template v-else-if="variant === 'video'">
      <rect x="3" y="5" width="18" height="14" rx="3" fill="#EDE9FE" stroke="#7C3AED" stroke-width="1.5" />
      <path d="M10 9.5L15.5 12L10 14.5V9.5Z" fill="#6D28D9" />
    </template>

    <!-- Audio -->
    <template v-else-if="variant === 'audio'">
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
    <template v-else-if="variant === 'trash'">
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

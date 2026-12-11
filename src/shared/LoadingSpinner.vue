<script setup lang="ts">
import { onMounted } from 'vue';
import { ring2 } from 'ldrs';

withDefaults(
  defineProps<{
    label?: string;
    size?: number;
    color?: string;
    inline?: boolean;
  }>(),
  {
    label: '',
    size: 36,
    color: '#06a7ff',
    inline: false
  }
);

let registered = false;
function ensureRegistered() {
  if (registered) return;
  if (typeof window !== 'undefined' && typeof customElements !== 'undefined') {
    if (!customElements.get('l-ring-2')) {
      ring2.register();
    }
    registered = true;
  }
}

ensureRegistered();
onMounted(() => {
  ensureRegistered();
});
</script>

<template>
  <div class="loading-spinner" :class="{ 'loading-inline': inline }" role="status" aria-live="polite">
    <l-ring-2
      :size="String(size)"
      :stroke="String(inline ? 2.5 : 3.5)"
      stroke-length="0.25"
      bg-opacity="0.14"
      speed="0.85"
      :color="color"
      aria-hidden="true"
    />
    <span v-if="label" class="loading-label">{{ label }}</span>
  </div>
</template>

<style scoped>
.loading-spinner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  color: #4b5563;
}

.loading-spinner.loading-inline {
  flex-direction: row;
  padding: 0;
}

.loading-label {
  margin-top: 10px;
  font-size: 12px;
  color: #4b5563;
  text-align: center;
}

.loading-spinner.loading-inline .loading-label {
  margin-top: 0;
  margin-left: 10px;
}
</style>

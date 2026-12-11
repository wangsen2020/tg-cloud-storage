<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

export interface ContextMenuItem {
  key: string;
  label: string;
  danger?: boolean;
  dividerBefore?: boolean;
}

const props = defineProps<{
  visible: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
}>();

const emit = defineEmits<{
  (e: 'select', key: string): void;
  (e: 'close'): void;
}>();

const menuRef = ref<HTMLElement | null>(null);
const clampedX = ref(0);
const clampedY = ref(0);

function updatePosition() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const rect = menuRef.value?.getBoundingClientRect();
  const w = rect?.width || 168;
  const h = rect?.height || props.items.length * 32 + 12;
  clampedX.value = Math.max(8, Math.min(props.x, vw - w - 8));
  clampedY.value = Math.max(8, Math.min(props.y, vh - h - 8));
}

watch(
  () => [props.visible, props.x, props.y, props.items.length],
  async ([open]) => {
    if (!open) return;
    clampedX.value = props.x;
    clampedY.value = props.y;
    await nextTick();
    updatePosition();
  },
  { immediate: true }
);

const menuStyle = computed(() => ({
  left: `${clampedX.value}px`,
  top: `${clampedY.value}px`
}));

function handleGlobalPointerDown(ev: Event) {
  if (!props.visible) return;
  const target = ev.target as Node | null;
  if (menuRef.value && target && menuRef.value.contains(target)) return;
  emit('close');
}

function handleKeydown(ev: KeyboardEvent) {
  if (!props.visible) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    emit('close');
  }
}

function handleWindowScrollOrResize() {
  if (props.visible) emit('close');
}

onMounted(() => {
  window.addEventListener('mousedown', handleGlobalPointerDown, true);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleWindowScrollOrResize);
  window.addEventListener('scroll', handleWindowScrollOrResize, true);
});

onBeforeUnmount(() => {
  window.removeEventListener('mousedown', handleGlobalPointerDown, true);
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleWindowScrollOrResize);
  window.removeEventListener('scroll', handleWindowScrollOrResize, true);
});
</script>

<template>
  <div
    v-if="visible && items.length > 0"
    ref="menuRef"
    class="ctx-menu"
    role="menu"
    :style="menuStyle"
    @contextmenu.prevent
  >
    <template v-for="item in items" :key="item.key">
      <div v-if="item.dividerBefore" class="ctx-divider" />
      <button
        type="button"
        role="menuitem"
        class="ctx-item"
        :class="{ 'ctx-danger': item.danger }"
        @click="emit('select', item.key)"
      >
        {{ item.label }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.ctx-menu {
  position: fixed;
  z-index: 1100;
  min-width: 156px;
  padding: 5px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
}

.ctx-divider {
  height: 1px;
  background: #f3f4f6;
  margin: 4px 0;
}

.ctx-item {
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #1f2937;
  font-family: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: center;
  white-space: nowrap;
}

.ctx-item:hover {
  background: #f0f9ff;
  color: #0284c7;
}

.ctx-item.ctx-danger {
  color: #e11d48;
}

.ctx-item.ctx-danger:hover {
  background: #fff1f2;
  color: #be123c;
}
</style>

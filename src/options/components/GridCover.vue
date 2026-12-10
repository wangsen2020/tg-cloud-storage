<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import FileIcon from '../../shared/FileIcon.vue';
import type { CloudFileRecord } from '../../shared/types';
import { db, cacheCover } from '../../storage/db';
import { getConfig } from '../../storage/config';
import { TelegramBotAdapter } from '../../storage/adapters/telegram';
const props = defineProps<{ file: CloudFileRecord }>();
const host = ref<HTMLElement>();
const url = ref('');
let alive = true;
let observer: IntersectionObserver;
async function load() {
  const file = props.file;
  if (!file.id) return;
  let blob = (await db.thumbs.get(file.id))?.blob;
  if (!blob && file.thumbFileId) {
    const adapter = new TelegramBotAdapter(await getConfig());
    blob = await adapter.downloadChunks(
      [{ index: 0, messageId: 0, size: 0, fileId: file.thumbFileId }],
      'image/jpeg'
    );
    await cacheCover(file.id, blob);
  }
  if (alive && blob) url.value = URL.createObjectURL(blob);
}
onMounted(() => {
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer.disconnect();
      void load().catch(() => {});
    }
  });
  observer.observe(host.value!);
});
onBeforeUnmount(() => {
  alive = false;
  observer?.disconnect();
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>
<template>
  <span ref="host" class="cover"
    ><img v-if="url" :src="url" alt="" /><FileIcon
      v-else
      :kind="file.category"
      :size="38"
  /></span>
</template>
<style scoped>
.cover {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: inherit;
}
.cover img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>

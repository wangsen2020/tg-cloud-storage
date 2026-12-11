<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { liveQuery } from 'dexie';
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
let subscription: { unsubscribe(): void } | undefined;
let remoteAttempted = false;
let generation = 0;
async function load(blob?: Blob) {
  const current = ++generation;
  const file = props.file;
  if (!file.id) return;
  if (!blob && !remoteAttempted) {
    remoteAttempted = true;
    const thumbFileId = (await db.files.get(file.id))?.thumbFileId;
    if (thumbFileId) {
      const adapter = new TelegramBotAdapter(await getConfig());
      blob = await adapter.downloadChunks(
        [{ index: 0, messageId: 0, size: 0, fileId: thumbFileId }],
        'image/jpeg'
      );
      const downloaded = blob;
      await db.transaction('rw', db.thumbs, async () => {
        // Do not overwrite a cover repaired while the old remote image loaded.
        if (!await db.thumbs.get(file.id!)) await cacheCover(file.id!, downloaded);
      });
    }
  }
  if (alive && current === generation) {
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = blob ? URL.createObjectURL(blob) : '';
  }
}
onMounted(() => {
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      observer.disconnect();
      subscription = liveQuery(() => db.thumbs.get(props.file.id!)).subscribe({
        next: entry => { void load(entry?.blob).catch(() => {}); },
        error: () => {}
      });
    }
  });
  observer.observe(host.value!);
});
onBeforeUnmount(() => {
  alive = false;
  observer?.disconnect();
  subscription?.unsubscribe();
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>
<template>
  <span ref="host" class="cover"
    ><img v-if="url" :src="url" alt="" /><FileIcon
      v-else
      :kind="file.category"
      :filename="file.name"
      :mime-type="file.mimeType"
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

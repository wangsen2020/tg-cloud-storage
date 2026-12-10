import { db, cacheCover } from './db';
import { getConfig } from './config';
import { TelegramBotAdapter } from './adapters/telegram';
import { resizeCover } from './uploads';
import { isBlankCover, videoFrame } from './frame';
import type { CloudFileRecord } from '../shared/types';

// Called only when an original is already available for preview/download.
// Opening the grid never downloads a full video to repair its cover.
export async function rememberCover(file: CloudFileRecord, blob: Blob) {
  if (!file.id || !['image', 'video'].includes(file.category)) return;
  const id = file.id;
  await navigator.locks.request('tg-cover:' + id, async () => {
    const cached = (await db.thumbs.get(id))?.blob;
    if (cached && (file.category === 'image' || !await isBlankCover(cached))) return;
    const cover = file.category === 'image' ? await resizeCover(blob) : await videoFrame(blob);
    await cacheCover(id, cover);
    if (file.category === 'video') {
      try {
        const adapter = new TelegramBotAdapter(await getConfig());
        const [ref] = await adapter.uploadBlob(cover, 'cover.jpg', 'image/jpeg');
        await db.files.update(id, { thumbFileId: ref.fileId, coverMessageId: ref.messageId, updatedAt: Date.now() });
      } catch {
        // The local repaired cover stays available if the optional cloud copy fails.
      }
    }
  });
}

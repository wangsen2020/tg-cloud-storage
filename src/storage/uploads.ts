import { storageText as t } from '../shared/i18n/storage';
import { db, addFileRecord, cacheCover } from './db';
import { getConfig } from './config';
import { TelegramBotAdapter, TelegramRejected } from './adapters/telegram';
import { inferCategory, type ChunkRef } from '../shared/types';

export interface UploadInput {
  id: string;
  name: string;
  mime: string;
  folderId: number;
  url?: string;
  sourceUrl?: string;
  pageTitle?: string;
  poster?: string;
  quality?: string;
}
export interface UploadJob extends UploadInput {
  chat: string;
  bot: string;
  chunkSizeMB: number;
  confirmed: ChunkRef[];
  sending: number | null;
  paused: boolean;
  thumbFileId?: string;
}
export async function stageUpload(
  input: UploadInput,
  blob?: Blob,
  thumb?: Blob
) {
  const config = await getConfig();
  if (!config.botToken || !config.chatId) throw Error(t.setupRequired);
  const bot = config.botToken.split(':')[0];
  return db.transaction('rw', db.jobs, db.sources, db.files, async () => {
    if (await db.files.where('transferKey').equals(input.id).first())
      return 'done';
    if (await db.jobs.get(input.id)) return 'queued';
    await db.jobs.add({
      ...input,
      bot,
      chat: config.chatId,
      chunkSizeMB: config.chunkSizeMB,
      confirmed: [],
      sending: null,
      paused: false
    });
    if (blob) await db.sources.add({ id: input.id, blob });
    if (thumb) await db.sources.add({ id: input.id + '/thumb', blob: thumb });
    return 'queued';
  });
}
export async function resizeCover(blob: Blob) {
  const image = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 320 / Math.max(image.width, image.height));
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(image.width * scale)),
      Math.max(1, Math.round(image.height * scale))
    );
    canvas
      .getContext('2d')!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.7 });
  } finally {
    image.close();
  }
}
export async function runUpload(
  id: string,
  progress?: (percent: number, detail?: string) => void
) {
  return navigator.locks.request('tg-upload:' + id, async () => {
    const job = await db.jobs.get(id);
    if (!job) {
      const saved = await db.files.where('transferKey').equals(id).first();
      if (saved) return saved;
      throw Error(t.taskMissing);
    }
    if (job.paused) throw Error(t.paused);
    if (job.sending !== null)
      throw Error(t.unknownResult);
    const config = await getConfig();
    if (config.chatId !== job.chat || config.botToken.split(':')[0] !== job.bot)
      throw Error(t.restoreSettings);
    let blob = (await db.sources.get(id))?.blob;
    if (!blob) {
      if (!job.url) throw Error(t.missingSource);
      const response = await fetch(job.url, {
        credentials: 'omit',
        redirect: 'error'
      });
      if (!response.ok) throw Error(t.sourceFailed(response.status));
      blob = await response.blob();
      await db.sources.put({ id, blob });
    }
    let cover = (await db.sources.get(id + '/thumb'))?.blob;
    const mime = job.mime || blob.type;
    if (!cover && (job.poster || mime.startsWith('image/'))) {
      try {
        let source = blob;
        if (job.poster) {
          const res = await fetch(job.poster, {
            credentials: 'omit',
            redirect: 'error'
          });
          if (!res.ok) throw Error();
          source = await res.blob();
        }
        cover = await resizeCover(source);
        await db.sources.put({ id: id + '/thumb', blob: cover });
      } catch {
        /* A missing cover does not prevent saving the original. */
      }
    }
    if (!cover && inferCategory(job.name, mime) === 'video') {
      try {
        if (typeof document !== 'undefined') {
          const { videoFrame } = await import('./frame');
          cover = await videoFrame(blob);
          await db.sources.put({ id: id + '/thumb', blob: cover });
        } else {
          await navigator.locks.request('tg-video-frame', async () => {
            if (!(await chrome.offscreen.hasDocument()))
              await chrome.offscreen.createDocument({
                url: 'frame.html',
                reasons: [chrome.offscreen.Reason.BLOBS],
                justification: 'Generate a thumbnail for a saved video'
              });
            try {
              await chrome.runtime.sendMessage({ type: 'tgcloud:frame', id });
            } finally {
              await chrome.offscreen.closeDocument();
            }
          });
          cover = (await db.sources.get(id + '/thumb'))?.blob;
        }
      } catch {
        /* Browser codecs may not support the original. */
      }
    }
    const adapter = new TelegramBotAdapter({
      ...config,
      chunkSizeMB: job.chunkSizeMB
    });
    const chunks = await adapter
      .uploadBlob(blob, job.name, mime, progress, {
        confirmed: job.confirmed,
        thumbnail: cover,
        before: async (index) => {
          await db.transaction('rw', db.jobs, async () => {
            if ((await db.jobs.get(id))?.paused) throw Error(t.paused);
            await db.jobs.update(id, { sending: index });
          });
        },
        after: async (ref, thumb) => {
          job.confirmed.push(ref);
          if (thumb) job.thumbFileId = thumb;
          await db.jobs.update(id, {
            confirmed: job.confirmed,
            sending: null,
            thumbFileId: job.thumbFileId
          });
        }
      })
      .catch(async (error) => {
        if (error instanceof TelegramRejected)
          await db.jobs.update(id, { sending: null });
        throw error;
      });
    let coverMessageId: number | undefined;
    if (cover && !job.thumbFileId) {
      try {
        const [ref] = await adapter.uploadBlob(
          cover,
          'cover.jpg',
          'image/jpeg'
        );
        job.thumbFileId = ref.fileId;
        coverMessageId = ref.messageId;
      } catch {
        /* The original is complete and the local preview remains available. */
      }
    }
    const size = blob.size;
    return db.transaction(
      'rw',
      [db.jobs, db.sources, db.thumbs, db.files, db.meta, db.folderCounts],
      async () => {
        const now = Date.now();
        const saved = await addFileRecord({
          transferKey: id,
          folderId: job.folderId,
          name: job.name,
          mimeType: mime,
          size,
          category: inferCategory(job.name, mime),
          provider: 'telegram',
          status: 'active',
          chunks,
          sourceUrl: job.sourceUrl,
          pageTitle: job.pageTitle,
          quality: job.quality,
          thumbFileId: job.thumbFileId,
          coverMessageId,
          createdAt: now,
          updatedAt: now,
          deletedAt: 0
        });
        if (cover) await cacheCover(saved.id!, cover);
        await db.sources.bulkDelete([id, id + '/thumb']);
        await db.jobs.delete(id);
        return saved;
      }
    );
  });
}

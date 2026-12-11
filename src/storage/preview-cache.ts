import type { CloudFileRecord } from '../shared/types';
import { db, type TgCloudDatabase } from './db';

const MAX_MEMORY_ENTRIES = 32;
const MAX_DB_ENTRIES = 120;
const MAX_CACHEABLE_BYTES = 25 * 1024 * 1024; // 25 MiB

interface MemoryCacheEntry {
  updatedAt: number;
  blob: Blob;
}

// Keyed by `${db.name}:${file.id}` so isolated test DBs never collide.
const memoryCache = new Map<string, MemoryCacheEntry>();

function memKey(database: TgCloudDatabase, id: number): string {
  return `${database.name}:${id}`;
}

function putMemory(database: TgCloudDatabase, id: number, updatedAt: number, blob: Blob) {
  const key = memKey(database, id);
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  }
  memoryCache.set(key, { updatedAt, blob });
  while (memoryCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (!oldestKey) break;
    memoryCache.delete(oldestKey);
  }
}

export function clearMemoryPreviewCache() {
  memoryCache.clear();
}

export async function getCachedPreviewBlob(
  file: CloudFileRecord,
  database: TgCloudDatabase = db
): Promise<Blob | null> {
  if (!file.id) return null;
  const key = memKey(database, file.id);
  const mem = memoryCache.get(key);
  if (mem && mem.updatedAt === file.updatedAt) {
    // Refresh LRU order
    memoryCache.delete(key);
    memoryCache.set(key, mem);
    return mem.blob;
  }

  const record = await database.mediaCache.get(file.id);
  if (!record || record.updatedAt !== file.updatedAt) {
    return null;
  }

  putMemory(database, file.id, file.updatedAt, record.blob);
  void database.mediaCache.update(file.id, { accessedAt: Date.now() }).catch(() => {});
  return record.blob;
}

export async function setCachedPreviewBlob(
  file: CloudFileRecord,
  blob: Blob,
  database: TgCloudDatabase = db
): Promise<void> {
  if (!file.id || blob.size === 0 || blob.size > MAX_CACHEABLE_BYTES) return;
  const id = file.id;
  putMemory(database, id, file.updatedAt, blob);

  await database.transaction('rw', database.mediaCache, async () => {
    await database.mediaCache.put({
      id,
      updatedAt: file.updatedAt,
      accessedAt: Date.now(),
      size: blob.size,
      mimeType: file.mimeType || blob.type || 'application/octet-stream',
      blob
    });
    const total = await database.mediaCache.count();
    const excess = total - MAX_DB_ENTRIES;
    if (excess > 0) {
      const oldestKeys = await database.mediaCache
        .orderBy('accessedAt')
        .limit(excess)
        .primaryKeys();
      await database.mediaCache.bulkDelete(oldestKeys);
    }
  });
}

export async function invalidatePreviewCache(
  fileId: number,
  database: TgCloudDatabase = db
): Promise<void> {
  memoryCache.delete(memKey(database, fileId));
  await database.mediaCache.delete(fileId);
}

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TgCloudDatabase,
  addFileRecord,
  permanentlyDeleteFile,
  replaceFileChunks
} from '../src/storage/db';
import {
  clearMemoryPreviewCache,
  getCachedPreviewBlob,
  invalidatePreviewCache,
  setCachedPreviewBlob
} from '../src/storage/preview-cache';

describe('Preview media cache (memory + IndexedDB)', () => {
  let testDb: TgCloudDatabase;

  beforeEach(() => {
    clearMemoryPreviewCache();
    testDb = new TgCloudDatabase(`test_cache_db_${Date.now()}_${Math.random()}`);
  });

  it('caches blobs in memory and IndexedDB, invalidates on updatedAt change or delete', async () => {
    const now = Date.now();
    const record = await addFileRecord(
      {
        folderId: 0,
        name: 'photo.png',
        mimeType: 'image/png',
        size: 12,
        category: 'image',
        status: 'active',
        provider: 'telegram',
        chunks: [{ index: 0, fileId: 'img1', messageId: 101, size: 12 }],
        createdAt: now,
        updatedAt: now,
        deletedAt: 0
      },
      testDb
    );

    expect(await getCachedPreviewBlob(record, testDb)).toBeNull();

    const blob = new Blob(['hello-image!'], { type: 'image/png' });
    await setCachedPreviewBlob(record, blob, testDb);

    // Memory hit
    const memHit = await getCachedPreviewBlob(record, testDb);
    expect(memHit).not.toBeNull();
    expect(await memHit!.text()).toBe('hello-image!');

    // IndexedDB hit after clearing memory cache
    clearMemoryPreviewCache();
    const dbHit = await getCachedPreviewBlob(record, testDb);
    expect(dbHit).not.toBeNull();
    const storedMeta = await testDb.mediaCache.get(record.id!);
    expect(storedMeta?.size).toBe(blob.size);
    expect(storedMeta?.mimeType).toBe('image/png');

    // Stale updatedAt misses cache
    expect(await getCachedPreviewBlob({ ...record, updatedAt: now + 500 }, testDb)).toBeNull();

    // replaceFileChunks invalidates mediaCache
    const replaced = await replaceFileChunks(
      record.id!,
      [{ index: 0, fileId: 'img1_v2', messageId: 102, size: 15 }],
      15,
      'image/png',
      testDb
    );
    expect(replaced).toBeDefined();
    expect(await testDb.mediaCache.get(record.id!)).toBeUndefined();

    // Re-cache and test invalidatePreviewCache + permanentlyDeleteFile
    await setCachedPreviewBlob(replaced!, new Blob(['v2'], { type: 'image/png' }), testDb);
    expect(await getCachedPreviewBlob(replaced!, testDb)).not.toBeNull();
    await invalidatePreviewCache(record.id!, testDb);
    expect(await getCachedPreviewBlob(replaced!, testDb)).toBeNull();

    await setCachedPreviewBlob(replaced!, new Blob(['v2b'], { type: 'image/png' }), testDb);
    await permanentlyDeleteFile(record.id!, testDb);
    expect(await testDb.mediaCache.get(record.id!)).toBeUndefined();
  });
});

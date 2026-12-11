import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TgCloudDatabase,
  addFileRecord,
  createFolder,
  exportSnapshot,
  getFolderPath,
  getSummaryCounts,
  importSnapshot,
  permanentlyDeleteFile,
  queryFiles,
  replaceFileChunks,
  restoreFile,
  trashFile
} from '../src/storage/db';

describe('TgCloudDatabase (Dexie virtual drive)', () => {
  let testDb: TgCloudDatabase;

  beforeEach(async () => {
    testDb = new TgCloudDatabase(`test_db_${Date.now()}_${Math.random()}`);
  });

  it('supports folders, indexed pagination, category filtering, trash/restore and snapshots', async () => {
    const rootCourse = await createFolder(0, '高数期末资料', testDb);
    const subFolder = await createFolder(rootCourse.id!, '历年真题', testDb);
    const path = await getFolderPath(subFolder.id!, testDb);
    expect(path.map((f) => f.name)).toEqual(['高数期末资料', '历年真题']);

    const now = Date.now();
    const docRecord = await addFileRecord(
      {
        folderId: subFolder.id!,
        name: '高数2025真题.pdf',
        mimeType: 'application/pdf',
        size: 1024 * 500,
        category: 'document',
        status: 'active',
        provider: 'telegram',
        chunks: [{ index: 0, fileId: 'f1', messageId: 11, size: 1024 * 500 }],
        createdAt: now,
        updatedAt: now,
        deletedAt: 0
      },
      testDb
    );

    await addFileRecord(
      {
        folderId: 0,
        name: '黑板公式截图.png',
        mimeType: 'image/png',
        size: 1024 * 120,
        category: 'image',
        status: 'active',
        provider: 'telegram',
        chunks: [{ index: 0, fileId: 'f2', messageId: 12, size: 1024 * 120 }],
        createdAt: now + 10,
        updatedAt: now + 10,
        deletedAt: 0
      },
      testDb
    );

    const stats = await getSummaryCounts(testDb);
    expect(stats.all).toBe(2);
    expect(stats.document).toBe(1);
    expect(stats.image).toBe(1);
    expect(stats.trash).toBe(0);

    const folderRes = await queryFiles({ folderId: subFolder.id!, status: 'active' }, testDb);
    expect(folderRes.total).toBe(1);
    expect(folderRes.items[0].name).toBe('高数2025真题.pdf');

    const searchRes = await queryFiles({ keyword: '黑板', status: 'active' }, testDb);
    expect(searchRes.total).toBe(1);
    expect(searchRes.items[0].category).toBe('image');

    await trashFile(docRecord.id!, testDb);
    const afterTrash = await getSummaryCounts(testDb);
    expect(afterTrash.all).toBe(1);
    expect(afterTrash.trash).toBe(1);

    await restoreFile(docRecord.id!, testDb);
    const afterRestore = await getSummaryCounts(testDb);
    expect(afterRestore.all).toBe(2);
    expect(afterRestore.trash).toBe(0);

    const replaced = await replaceFileChunks(
      docRecord.id!,
      [{ index: 0, fileId: 'f1_v2', messageId: 21, size: 1024 * 700 }],
      1024 * 700,
      'application/pdf',
      testDb
    );
    expect(replaced?.chunks[0].fileId).toBe('f1_v2');
    const afterReplace = await getSummaryCounts(testDb);
    expect(afterReplace.totalBytes).toBe(1024 * 700 + 1024 * 120);

    // Export and import into a fresh DB
    const snapshot = await exportSnapshot(testDb);
    const freshDb = new TgCloudDatabase(`fresh_db_${Date.now()}`);
    const imported = await importSnapshot(snapshot, freshDb);
    expect(imported.addedFolders).toBe(2);
    expect(imported.addedFiles).toBe(2);

    const freshStats = await getSummaryCounts(freshDb);
    expect(freshStats.all).toBe(2);

    await permanentlyDeleteFile(docRecord.id!, testDb);
    expect((await getSummaryCounts(testDb)).all).toBe(1);
  });
});

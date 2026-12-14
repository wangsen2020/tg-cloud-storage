import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TgCloudDatabase,
  addFileRecord,
  createFolder,
  deleteFolder,
  exportSnapshot,
  getFolderPath,
  getSummaryCounts,
  importSnapshot,
  listCloudAccounts,
  moveFiles,
  moveFolders,
  permanentlyDeleteFile,
  queryFiles,
  replaceFileChunks,
  restoreFile,
  saveCloudAccount,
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

  it('supports batch moveFiles with folderCounts and safe deleteFolder', async () => {
    const folderA = await createFolder(0, 'A目录', testDb);
    const folderB = await createFolder(0, 'B目录', testDb);
    const now = Date.now();

    const f1 = await addFileRecord(
      {
        folderId: folderA.id!,
        name: 'img1.png',
        mimeType: 'image/png',
        size: 100,
        category: 'image',
        status: 'active',
        provider: 'telegram',
        chunks: [{ index: 0, fileId: 'f1', messageId: 1, size: 100 }],
        createdAt: now,
        updatedAt: now,
        deletedAt: 0
      },
      testDb
    );
    const f2 = await addFileRecord(
      {
        folderId: 0,
        name: 'img2.png',
        mimeType: 'image/png',
        size: 200,
        category: 'image',
        status: 'active',
        provider: 'telegram',
        chunks: [{ index: 0, fileId: 'f2', messageId: 2, size: 200 }],
        createdAt: now + 1,
        updatedAt: now + 1,
        deletedAt: 0
      },
      testDb
    );

    expect((await testDb.folderCounts.get(folderA.id!))?.count).toBe(1);
    await expect(deleteFolder(folderA.id!, testDb)).rejects.toThrow('folder still contains files');

    const moved = await moveFiles([f1.id!, f2.id!], folderB.id!, testDb);
    expect(moved).toBe(2);
    expect((await testDb.folderCounts.get(folderA.id!))?.count).toBe(0);
    expect((await testDb.folderCounts.get(folderB.id!))?.count).toBe(2);

    const inB = await queryFiles({ folderId: folderB.id!, status: 'active' }, testDb);
    expect(inB.total).toBe(2);

    // Moving to same folder is a no-op
    expect(await moveFiles([f1.id!], folderB.id!, testDb)).toBe(0);

    // Non-empty folderB still cannot be deleted; empty folderA can be deleted
    await expect(deleteFolder(folderB.id!, testDb)).rejects.toThrow();
    await deleteFolder(folderA.id!, testDb);
    expect(await testDb.folders.get(folderA.id!)).toBeUndefined();
  });

  it('persists cloud provider accounts in IndexedDB v5 accounts table', async () => {
    const now = Date.now();
    await saveCloudAccount(
      {
        id: 'telegram:default',
        provider: 'telegram',
        displayName: '我的 Telegram 云盘',
        enabled: true,
        status: 'connected',
        credentials: { chatId: '-100123456' },
        quotaText: '∞ 无限',
        createdAt: now,
        updatedAt: now
      },
      testDb
    );
    const accounts = await listCloudAccounts(testDb);
    expect(accounts).toHaveLength(1);
    expect(accounts[0].displayName).toBe('我的 Telegram 云盘');
    expect(accounts[0].status).toBe('connected');
  });

  it('supports moveFolders with cycle detection and duplicate name guard', async () => {
    const parent = await createFolder(0, '父目录', testDb);
    const child = await createFolder(parent.id!, '子目录', testDb);
    const target = await createFolder(0, '目标目录', testDb);

    // Prevent moving parent into itself or its descendant
    await expect(moveFolders([parent.id!], parent.id!, testDb)).rejects.toThrow('move a folder into itself or one of its subfolders');
    await expect(moveFolders([parent.id!], child.id!, testDb)).rejects.toThrow('move a folder into itself or one of its subfolders');

    // Move child to target
    expect(await moveFolders([child.id!], target.id!, testDb)).toBe(1);
    expect((await testDb.folders.get(child.id!))?.parentId).toBe(target.id);

    // Duplicate name guard
    await createFolder(0, '子目录', testDb);
    await expect(moveFolders([child.id!], 0, testDb)).rejects.toThrow('already contains a folder named');
  });
});

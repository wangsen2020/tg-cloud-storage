import { storageText as t } from '../shared/i18n/storage';
import Dexie, { type Table } from 'dexie';
import type {
  CloudAccountRecord,
  CloudFileRecord,
  CloudFolderRecord,
  FileCategory,
  FileStatus,
  SummaryStats
} from '../shared/types';

interface MetaRecord {
  key: string;
  value: SummaryStats;
}

export interface FileQueryParams {
  folderId?: number | null;
  category?: FileCategory | 'all';
  status?: FileStatus;
  keyword?: string;
  page?: number;
  pageSize?: number;
  before?: [number, number];
}

export interface FileQueryResult {
  items: CloudFileRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CloudIndexSnapshot {
  version: 1;
  exportedAt: number;
  folders: CloudFolderRecord[];
  files: CloudFileRecord[];
}

export function createEmptyStats(): SummaryStats {
  return {
    all: 0,
    image: 0,
    video: 0,
    document: 0,
    audio: 0,
    other: 0,
    trash: 0,
    totalBytes: 0
  };
}

export interface MediaCacheRecord {
  id: number;
  updatedAt: number;
  accessedAt: number;
  size: number;
  mimeType: string;
  blob: Blob;
}

export class TgCloudDatabase extends Dexie {
  folderCounts!: Table<{id:number; count:number},number>;
  jobs!: Table<import("./uploads").UploadJob, string>;
  sources!: Table<{id:string; blob:Blob}, string>;
  thumbs!: Table<{id:number; blob:Blob}, number>;
  mediaCache!: Table<MediaCacheRecord, number>;
  accounts!: Table<CloudAccountRecord, string>;
  folders!: Table<CloudFolderRecord, number>;
  files!: Table<CloudFileRecord, number>;
  meta!: Table<MetaRecord, string>;

  constructor(name = 'tg_cloud_storage_db') {
    super(name);
    this.version(1).stores({
      folders: '++id, parentId, name, createdAt, updatedAt, [parentId+name]',
      files:
        '++id, folderId, category, status, name, createdAt, deletedAt, [status+folderId+createdAt], [status+category+createdAt]',
      meta: 'key'
    });
    this.version(2).stores({files:'++id, &transferKey, folderId, category, status, name, createdAt, deletedAt, [status+folderId+createdAt], [status+category+createdAt]', jobs:'id', sources:'id', thumbs:'id',folderCounts:'id'}).upgrade(async tx=>{
      const counts=new Map<number,number>();
      await tx.table('files').each(file=>{if(file.status==='active') counts.set(file.folderId,(counts.get(file.folderId)||0)+1)});
      await tx.table('folderCounts').bulkPut(Array.from(counts,([id,count])=>({id,count})));
    });
    this.version(3).stores({files:'++id,&transferKey,folderId,category,status,name,createdAt,deletedAt,[status+folderId+createdAt],[status+category+createdAt],[status+createdAt+id],[status+folderId+createdAt+id],[status+category+createdAt+id]'});
    this.version(4).stores({
      mediaCache: 'id, updatedAt, accessedAt'
    });
    this.version(5).stores({
      accounts: 'id, provider, enabled, updatedAt'
    });
  }
}

export async function listCloudAccounts(database: TgCloudDatabase = db): Promise<CloudAccountRecord[]> {
  return database.accounts.orderBy('updatedAt').reverse().toArray();
}

export async function saveCloudAccount(
  account: CloudAccountRecord,
  database: TgCloudDatabase = db
): Promise<void> {
  await database.accounts.put(account);
}

export const db = new TgCloudDatabase();

// A 320 px JPEG is at most 200 KiB; keep a bounded number of cached covers.
export async function cacheCover(id:number,blob:Blob, database:TgCloudDatabase=db) {
  if(blob.size>200*1024) return;
  await database.transaction('rw',database.thumbs,async()=>{
    await database.thumbs.put({id,blob});
    const excess=await database.thumbs.count()-2048;
    if(excess>0) await database.thumbs.bulkDelete(await database.thumbs.orderBy(':id').limit(excess).primaryKeys());
  });
}

async function folderDelta(database:TgCloudDatabase,id:number,delta:number) {
  const prev=await database.folderCounts.get(id);
  await database.folderCounts.put({id,count:Math.max(0,(prev?.count??0)+delta)});
}

function applyStatsDelta(
  stats: SummaryStats,
  record: Pick<CloudFileRecord, 'status' | 'category' | 'size'>,
  sign: 1 | -1
): SummaryStats {
  const next = { ...stats };
  if (record.status === 'active') {
    next.all = Math.max(0, next.all + sign);
    next[record.category] = Math.max(0, next[record.category] + sign);
    next.totalBytes = Math.max(0, next.totalBytes + sign * (record.size || 0));
  } else {
    next.trash = Math.max(0, next.trash + sign);
  }
  return next;
}

async function computeStatsFromStore(database: TgCloudDatabase): Promise<SummaryStats> {
  const stats = createEmptyStats();
  await database.files.each((item) => {
    if (item.status === 'active') {
      stats.all += 1;
      stats[item.category] += 1;
      stats.totalBytes += item.size || 0;
    } else {
      stats.trash += 1;
    }
  });
  return stats;
}

async function readOrInitStats(database: TgCloudDatabase): Promise<SummaryStats> {
  const cached = await database.meta.get('stats');
  if (cached?.value) {
    return cached.value;
  }
  return createEmptyStats();
}

export async function getSummaryCounts(database: TgCloudDatabase = db): Promise<SummaryStats> {
  return readOrInitStats(database);
}

export async function recomputeSummaryCounts(database: TgCloudDatabase = db): Promise<SummaryStats> {
  const computed = await computeStatsFromStore(database);
  await database.meta.put({ key: 'stats', value: computed });
  return computed;
}

export async function listFolders(
  parentId = 0,
  database: TgCloudDatabase = db
): Promise<CloudFolderRecord[]> {
  return database.folders.where('parentId').equals(parentId).sortBy('name');
}

export async function listAllFolders(database: TgCloudDatabase = db): Promise<CloudFolderRecord[]> {
  return database.folders.orderBy('name').toArray();
}

export async function getFolderPath(
  folderId: number,
  database: TgCloudDatabase = db
): Promise<CloudFolderRecord[]> {
  const chain: CloudFolderRecord[] = [];
  let cursorId = folderId;
  const visited = new Set<number>();
  while (cursorId > 0 && !visited.has(cursorId)) {
    visited.add(cursorId);
    const folder = await database.folders.get(cursorId);
    if (!folder) break;
    chain.unshift(folder);
    cursorId = folder.parentId;
  }
  return chain;
}

export async function createFolder(
  parentId: number,
  name: string,
  database: TgCloudDatabase = db
): Promise<CloudFolderRecord> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error(t.folderRequired);
  }
  const duplicate = await database.folders
    .where('[parentId+name]')
    .equals([parentId, trimmed])
    .first();
  if (duplicate) {
    throw new Error(t.folderExists(trimmed));
  }
  const now = Date.now();
  const record: CloudFolderRecord = {
    parentId,
    name: trimmed,
    createdAt: now,
    updatedAt: now
  };
  const id = await database.folders.add(record);
  return { ...record, id };
}

export async function renameFolder(
  id: number,
  newName: string,
  database: TgCloudDatabase = db
): Promise<void> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error(t.folderRequired);
  }
  const existing = await database.folders.get(id);
  if (!existing) throw new Error(t.folderMissing);
  const duplicate = await database.folders
    .where('[parentId+name]')
    .equals([existing.parentId, trimmed])
    .first();
  if (duplicate && duplicate.id !== id) {
    throw new Error(t.folderExists(trimmed));
  }
  await database.folders.update(id, { name: trimmed, updatedAt: Date.now() });
}

export async function deleteFolder(
  id: number,
  database: TgCloudDatabase = db
): Promise<void> {
  if (id <= 0) throw new Error(t.root);
  await database.transaction('rw', [database.folders, database.files, database.folderCounts], async () => {
    const folder = await database.folders.get(id);
    if (!folder) throw new Error(t.folderMissing);
    const childFolder = await database.folders.where('parentId').equals(id).first();
    if (childFolder) {
      throw new Error(t.subfolders);
    }
    const activeFile = await database.files.where('[status+folderId+createdAt]').between(['active', id, 0], ['active', id, Number.MAX_SAFE_INTEGER]).first();
    if (activeFile) {
      throw new Error(t.nonempty);
    }
    await database.folders.delete(id);
    await database.folderCounts.delete(id);
  });
}

export async function addFileRecord(
  record: Omit<CloudFileRecord, 'id'>,
  database: TgCloudDatabase = db
): Promise<CloudFileRecord> {
  return database.transaction('rw', [database.files,database.meta,database.folderCounts,database.thumbs], async () => {
    const stats = await readOrInitStats(database);
    const id = await database.files.add(record);
    if(record.status==='active') await folderDelta(database,record.folderId,1);
    await database.meta.put({
      key: 'stats',
      value: applyStatsDelta(stats, record, 1)
    });
    return { ...record, id };
  });
}

export async function renameFile(
  id: number,
  newName: string,
  database: TgCloudDatabase = db
): Promise<void> {
  const trimmed = newName.trim();
  if (!trimmed) throw new Error(t.nameRequired);
  await database.files.update(id, { name: trimmed, updatedAt: Date.now() });
}

export async function replaceFileChunks(
  id: number,
  chunks: CloudFileRecord['chunks'],
  size: number,
  mimeType: string,
  database: TgCloudDatabase = db
): Promise<CloudFileRecord | undefined> {
  return database.transaction('rw', [database.files, database.meta, database.mediaCache], async () => {
    const existing = await database.files.get(id);
    if (!existing) return undefined;
    const now = Date.now();
    await database.files.update(id, {
      chunks,
      size,
      mimeType,
      updatedAt: now
    });
    await database.mediaCache.delete(id);
    if (existing.status === 'active') {
      const stats = await readOrInitStats(database);
      const nextBytes = Math.max(0, stats.totalBytes - (existing.size || 0) + size);
      await database.meta.put({
        key: 'stats',
        value: { ...stats, totalBytes: nextBytes }
      });
    }
    return {
      ...existing,
      chunks,
      size,
      mimeType,
      updatedAt: now
    };
  });
}

export async function moveFile(
  id: number,
  targetFolderId: number,
  database: TgCloudDatabase = db
): Promise<void> {
  await moveFiles([id], targetFolderId, database);
}

export async function moveFiles(
  ids: number[],
  targetFolderId: number,
  database: TgCloudDatabase = db
): Promise<number> {
  const uniqueIds = Array.from(new Set(ids)).filter((id) => Number.isFinite(id) && id > 0);
  if (uniqueIds.length === 0) return 0;

  return database.transaction('rw', [database.files, database.folders, database.folderCounts], async () => {
    if (targetFolderId !== 0) {
      const targetFolder = await database.folders.get(targetFolderId);
      if (!targetFolder) {
        throw new Error(t.destinationMissing);
      }
    }
    let moved = 0;
    const now = Date.now();
    const countDeltas = new Map<number, number>();
    for (const id of uniqueIds) {
      const file = await database.files.get(id);
      if (!file || file.folderId === targetFolderId) continue;
      if (file.status === 'active') {
        countDeltas.set(file.folderId, (countDeltas.get(file.folderId) ?? 0) - 1);
        countDeltas.set(targetFolderId, (countDeltas.get(targetFolderId) ?? 0) + 1);
      }
      await database.files.update(id, { folderId: targetFolderId, updatedAt: now });
      moved += 1;
    }
    for (const [folderId, delta] of countDeltas) {
      if (delta !== 0) {
        await folderDelta(database, folderId, delta);
      }
    }
    return moved;
  });
}

export async function moveFolders(
  ids: number[],
  targetParentId: number,
  database: TgCloudDatabase = db
): Promise<number> {
  const uniqueIds = Array.from(new Set(ids)).filter((id) => Number.isFinite(id) && id > 0);
  if (uniqueIds.length === 0) return 0;

  return database.transaction('rw', [database.folders], async () => {
    if (targetParentId !== 0) {
      const targetFolder = await database.folders.get(targetParentId);
      if (!targetFolder) {
        throw new Error(t.destinationMissing);
      }
    }

    // Collect ancestor chain of targetParentId to prevent moving a folder into itself or its descendants.
    const targetAncestors = new Set<number>();
    let cursor = targetParentId;
    while (cursor > 0 && !targetAncestors.has(cursor)) {
      targetAncestors.add(cursor);
      const node = await database.folders.get(cursor);
      if (!node) break;
      cursor = node.parentId;
    }

    for (const id of uniqueIds) {
      if (targetAncestors.has(id)) {
        throw new Error(t.invalidMove);
      }
    }

    let moved = 0;
    const now = Date.now();
    for (const id of uniqueIds) {
      const folder = await database.folders.get(id);
      if (!folder || folder.parentId === targetParentId) continue;
      const duplicate = await database.folders
        .where('[parentId+name]')
        .equals([targetParentId, folder.name])
        .first();
      if (duplicate && duplicate.id !== id) {
        throw new Error(t.duplicate(folder.name));
      }
      await database.folders.update(id, { parentId: targetParentId, updatedAt: now });
      moved += 1;
    }
    return moved;
  });
}

export async function trashFile(id: number, database: TgCloudDatabase = db): Promise<void> {
  await database.transaction('rw', [database.files,database.meta,database.folderCounts,database.thumbs], async () => {
    const item = await database.files.get(id);
    if (!item || item.status === 'trashed') return;
    let stats = await readOrInitStats(database);
    const now = Date.now();
    await database.files.update(id, { status: 'trashed', deletedAt: now, updatedAt: now });
    await folderDelta(database,item.folderId,item.status==='active'?-1:1);
    stats = applyStatsDelta(stats, item, -1);
    stats = applyStatsDelta(stats, { ...item, status: 'trashed' }, 1);
    await database.meta.put({ key: 'stats', value: stats });
  });
}

export async function restoreFile(id: number, database: TgCloudDatabase = db): Promise<void> {
  await database.transaction('rw', [database.files,database.meta,database.folderCounts,database.thumbs], async () => {
    const item = await database.files.get(id);
    if (!item || item.status === 'active') return;
    let stats = await readOrInitStats(database);
    const now = Date.now();
    await database.files.update(id, { status: 'active', deletedAt: 0, updatedAt: now });
    await folderDelta(database,item.folderId,1);
    stats = applyStatsDelta(stats, item, -1);
    stats = applyStatsDelta(stats, { ...item, status: 'active' }, 1);
    await database.meta.put({ key: 'stats', value: stats });
  });
}

export async function permanentlyDeleteFile(
  id: number,
  database: TgCloudDatabase = db
): Promise<CloudFileRecord | undefined> {
  return database.transaction('rw', [database.files, database.meta, database.folderCounts, database.thumbs, database.mediaCache], async () => {
    const item = await database.files.get(id);
    if (!item) return undefined;
    const stats = await readOrInitStats(database);
    if (item.status === 'active') await folderDelta(database, item.folderId, -1);
    await database.thumbs.delete(id);
    await database.mediaCache.delete(id);
    await database.files.delete(id);
    await database.meta.put({ key: 'stats', value: applyStatsDelta(stats, item, -1) });
    return item;
  });
}

export async function listTrashedFiles(database: TgCloudDatabase = db): Promise<CloudFileRecord[]> {
  return database.files.where('status').equals('trashed').toArray();
}

export async function queryFiles(
  params: FileQueryParams,
  database: TgCloudDatabase = db
): Promise<FileQueryResult> {
  const status: FileStatus = params.status ?? 'active';
  const category = params.category ?? 'all';
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, params.pageSize ?? 20));
  const keyword = (params.keyword ?? '').trim().toLowerCase();

  const byCategory=status==='active' && category!=='all';
  const byFolder=!byCategory && status==='active' && typeof params.folderId==='number';
  const prefix=byCategory?[status,category]:byFolder?[status,params.folderId!]:[status];
  const index=byCategory?'[status+category+createdAt+id]':byFolder?'[status+folderId+createdAt+id]':'[status+createdAt+id]';
  const collection=database.files.where(index).between([...prefix,0,0],
    [...prefix,...(params.before??[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER])],true,false).reverse();
  if(keyword) {
    const filtered=collection.filter(item=>item.name.toLowerCase().includes(keyword));
    const total=await filtered.clone().count();
    return {items:await filtered.offset((page-1)*pageSize).limit(pageSize).toArray(),total,page,pageSize};
  }
  const stats=await getSummaryCounts(database);
  const total=byFolder?(await database.folderCounts.get(params.folderId!))?.count??0:
    status==='trashed'?stats.trash:byCategory?stats[category]:stats.all;
  const items=await collection.limit(pageSize).toArray();
  return {items,total,page,pageSize};
}

export async function exportSnapshot(database: TgCloudDatabase = db): Promise<CloudIndexSnapshot> {
  const [folders, files] = await Promise.all([
    database.folders.toArray(),
    database.files.toArray()
  ]);
  return {
    version: 1,
    exportedAt: Date.now(),
    folders,
    files
  };
}

export async function importSnapshot(
  snapshot: CloudIndexSnapshot,
  database: TgCloudDatabase = db
): Promise<{ addedFolders: number; addedFiles: number }> {
  if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.folders) || !Array.isArray(snapshot.files)) {
    throw new Error(t.invalidIndex);
  }

  return database.transaction('rw', [database.folders,database.files,database.meta,database.folderCounts,database.thumbs], async () => {
    const existingFolders = await database.folders.toArray();
    const folderKeyMap = new Map<string, number>();
    for (const f of existingFolders) {
      if (f.id) folderKeyMap.set(`${f.parentId}:${f.name}`, f.id);
    }

    const oldToNewFolderId = new Map<number, number>();
    oldToNewFolderId.set(0, 0);
    let addedFolders = 0;

    // Sort by id ascending to preserve parent creation order
    const sortedFolders = [...snapshot.folders].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    for (const f of sortedFolders) {
      const mappedParent = oldToNewFolderId.get(f.parentId) ?? 0;
      const key = `${mappedParent}:${f.name}`;
      const existId = folderKeyMap.get(key);
      if (existId) {
        if (f.id) oldToNewFolderId.set(f.id, existId);
      } else {
        const newId = await database.folders.add({
          parentId: mappedParent,
          name: f.name,
          createdAt: f.createdAt || Date.now(),
          updatedAt: f.updatedAt || Date.now()
        });
        addedFolders += 1;
        folderKeyMap.set(key, newId);
        if (f.id) oldToNewFolderId.set(f.id, newId);
      }
    }

    const existingFiles = await database.files.toArray();
    const existingSignatures = new Set(
      existingFiles.map((item) => item.chunks.map((c) => `${c.messageId}:${c.fileId}`).join('|'))
    );

    let addedFiles = 0;
    for (const file of snapshot.files) {
      const sig = file.chunks.map((c) => `${c.messageId}:${c.fileId}`).join('|');
      if (sig && existingSignatures.has(sig)) continue;
      await database.files.add({
        folderId: oldToNewFolderId.get(file.folderId) ?? 0,
        name: file.name,
        mimeType: file.mimeType,
        size: file.size,
        category: file.category,
        status: file.status,
        provider: file.provider ?? 'telegram',
        chunks: file.chunks,
        transferKey: file.transferKey, thumbFileId: file.thumbFileId, coverMessageId:file.coverMessageId, quality: file.quality,
        sourceUrl: file.sourceUrl,
        pageTitle: file.pageTitle,
        createdAt: file.createdAt || Date.now(),
        updatedAt: file.updatedAt || Date.now(),
        deletedAt: file.deletedAt || 0
      });
      if(file.status==='active') await folderDelta(database,oldToNewFolderId.get(file.folderId)??0,1);
      if (sig) existingSignatures.add(sig);
      addedFiles += 1;
    }

    const stats = await computeStatsFromStore(database);
    await database.meta.put({ key: 'stats', value: stats });
    return { addedFolders, addedFiles };
  });
}

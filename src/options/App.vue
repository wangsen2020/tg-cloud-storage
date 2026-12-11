<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElInput } from 'element-plus';
import {
  extractFilenameFromUrl,
  formatBytes,
  formatDateTime,
  type CloudFileRecord,
  type CloudFolderRecord,
  type FileCategory,
  type SummaryStats,
  type TgConfig,
  type TransferTask
} from '../shared/types';
import { APP_VERSION } from '../shared/version';
import { rememberCover } from '../storage/covers';
import type { TransferBroadcastMessage } from '../shared/messages';
import { DEFAULT_CONFIG, getConfig, saveConfig, subscribeConfig } from '../storage/config';
import {
  createEmptyStats,
  createFolder,
  deleteFolder,
  listTrashedFiles,
  exportSnapshot,
  getFolderPath,
  getSummaryCounts,
  importSnapshot,
  listAllFolders,
  listFolders,
  moveFiles,
  moveFolders,
  permanentlyDeleteFile,
  queryFiles,
  renameFile,
  renameFolder,
  replaceFileChunks,
  restoreFile,
  trashFile
} from '../storage/db';
import { getCachedPreviewBlob, setCachedPreviewBlob } from '../storage/preview-cache';
import { TelegramBotAdapter } from '../storage/adapters/telegram';
import { resolveFileIconVariant } from '../shared/file-icon';
import ToolbarIconButton from './components/ToolbarIconButton.vue';
import GridCover from './components/GridCover.vue';
import { stageUpload, runUpload } from '../storage/uploads';
import { db } from '../storage/db';
import { appendLog } from '../storage/logger';
import FileIcon from '../shared/FileIcon.vue';
import LoadingSpinner from '../shared/LoadingSpinner.vue';
import SettingsDrawer from './components/SettingsDrawer.vue';
import AccountSettingsModal from './components/AccountSettingsModal.vue';
import PreviewModal from './components/PreviewModal.vue';
import MoveFolderModal from './components/MoveFolderModal.vue';
import ContextMenu, { type ContextMenuItem } from './components/ContextMenu.vue';
import UrlUploadModal from './components/UrlUploadModal.vue';
import TransferToast from './components/TransferToast.vue';
import OnboardingWizard from './components/OnboardingWizard.vue';

type NavKey = 'all' | FileCategory | 'trash';

const CATEGORY_LABELS: Record<NavKey, string> = {
  all: '全部文件',
  image: '图片',
  document: '文档',
  video: '视频',
  audio: '音频',
  other: '其它',
  trash: '回收站'
};

const FILE_TYPE_TEXT: Record<FileCategory, string> = {
  image: '图片',
  document: '文档',
  video: '视频',
  audio: '音频',
  other: '文件'
};

const config = ref<TgConfig>({ ...DEFAULT_CONFIG });
const activeNav = ref<NavKey>('all');
const currentFolderId = ref(0);
const breadcrumbs = ref<CloudFolderRecord[]>([]);
const folders = ref<CloudFolderRecord[]>([]);
const allFolders = ref<CloudFolderRecord[]>([]);
const files = ref<CloudFileRecord[]>([]);
const stats = ref<SummaryStats>(createEmptyStats());

const keyword = ref('');
const page = ref(1);
const pageSizeKey = 'tg-cloud-page-size';
function preferredPageSize(): number {
  try {
    const val = Number(localStorage.getItem(pageSizeKey));
    return [10, 15, 20, 50, 100].includes(val) ? val : 20;
  } catch {
    return 20;
  }
}
const pageSize = ref(preferredPageSize());
watch(pageSize, (val) => {
  try { localStorage.setItem(pageSizeKey, String(val)); } catch { /* Storage may be unavailable. */ }
}, { flush: 'sync' });
const totalFiles = ref(0);
const viewModeKey = 'tg-cloud-view-mode';
function preferredViewMode(): 'list' | 'grid' {
  try { return localStorage.getItem(viewModeKey) === 'grid' ? 'grid' : 'list'; }
  catch { return 'list'; }
}
const viewMode = ref(preferredViewMode());
watch(viewMode, mode => {
  try { localStorage.setItem(viewModeKey, mode); } catch { /* Storage may be unavailable. */ }
}, { flush: 'sync' });

const selectedIds = ref<number[]>([]);
const selectedFolderIds = ref<number[]>([]);
const loading = ref(false);
const draggingOver = ref(false);
const internalDrag = ref<{ fileIds: number[]; folderIds: number[] } | null>(null);
const dropTargetFolderId = ref<number | null>(null);
const notice = ref<{ ok: boolean; text: string } | null>(null);

const settingsOpen = ref(false);
const accountModalOpen = ref(false);
const urlModalOpen = ref(false);
const urlUploading = ref(false);
const forceOnboarding = ref(false);
const wizardSkipped = ref(false);

const previewFile = ref<CloudFileRecord | null>(null);
const previewBlob = ref<Blob | null>(null);
const previewLoading = ref(false);
const previewSaving = ref(false);
const previewError = ref<string | null>(null);

const moveModalOpen = ref(false);
const moveTargetFileIds = ref<number[]>([]);
const moveTargetFolderIds = ref<number[]>([]);
const movingFiles = ref(false);

const ctxMenu = ref<{
  visible: boolean;
  x: number;
  y: number;
  kind: 'file' | 'folder';
  file?: CloudFileRecord;
  folder?: CloudFolderRecord;
}>({
  visible: false,
  x: 0,
  y: 0,
  kind: 'file'
});

const previewImages = computed(() => files.value.filter((f) => f.category === 'image'));
const previewImageIndex = computed(() => {
  if (!previewFile.value || previewFile.value.category !== 'image') return -1;
  return previewImages.value.findIndex((f) => f.id === previewFile.value?.id);
});
const hasPrevPreview = computed(() => previewImageIndex.value > 0);
const hasNextPreview = computed(
  () => previewImageIndex.value >= 0 && previewImageIndex.value < previewImages.value.length - 1
);

const tasks = ref<TransferTask[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);
const snapshotInputRef = ref<HTMLInputElement | null>(null);

const totalPages = computed(() => Math.max(1, Math.ceil(totalFiles.value / pageSize.value)));
const isConfigured = computed(() => Boolean(config.value.botToken && config.value.chatId));
const telegramAccountName = computed(
  () => config.value.accountName?.trim() || (config.value.chatId ? `TG (${config.value.chatId})` : '未绑定 Telegram')
);
const showOnboarding = computed(
  () => !wizardSkipped.value && (!isConfigured.value || forceOnboarding.value)
);
const selectedCount = computed(() => selectedIds.value.length + selectedFolderIds.value.length);
const allSelected = computed(() => {
  const totalSelectable = files.value.length + folders.value.length;
  if (totalSelectable === 0) return false;
  return (
    files.value.every((f) => f.id && selectedIds.value.includes(f.id)) &&
    folders.value.every((d) => d.id && selectedFolderIds.value.includes(d.id))
  );
});

watch(settingsOpen, async open=>{if(open) allFolders.value=await listAllFolders()});
let unsubscribeCfg: (() => void) | null = null;

let noticeTimer: ReturnType<typeof setTimeout> | null = null;

function showNotice(ok: boolean, text: string) {
  notice.value = { ok, text };
  void appendLog(ok ? 'exec' : 'error', ok ? 'info' : 'error', ok ? '操作' : '异常', text);
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = null;
    noticeTimer = null;
  }, 2600);
}

function upsertTask(task: TransferTask) {
  const idx = tasks.value.findIndex((t) => t.id === task.id);
  if (idx >= 0) {
    tasks.value[idx] = task;
  } else {
    tasks.value.unshift(task);
  }
  if (tasks.value.length > 5) {
    tasks.value = tasks.value.slice(0, 5);
  }
}

function resumeUpload(id:string) { void chrome.runtime.sendMessage({type:"tgcloud:resume",id}); }
function dismissTask(id: string) {
  tasks.value = tasks.value.filter((t) => t.id !== id);
}

const pageStarts=new Map<number,[number,number]>();
let viewSerial=0;
async function refreshView() {
  const serial=++viewSerial;
  if(page.value===1) pageStarts.clear();
  loading.value = true;
  try {
    const isTrash = activeNav.value === 'trash';
    const isAllRoot = activeNav.value === 'all' && !keyword.value.trim();

    const [queryRes, summaryRes, folderList, pathChain] = await Promise.all([
      queryFiles({
        folderId: activeNav.value === 'all' && !keyword.value.trim() ? currentFolderId.value : null,
        category: activeNav.value === 'all' || isTrash ? 'all' : activeNav.value,
        status: isTrash ? 'trashed' : 'active',
        keyword: keyword.value,
        page: page.value, before:keyword.value.trim()?undefined:pageStarts.get(page.value),
        pageSize: pageSize.value
      }),
      getSummaryCounts(),
      isAllRoot ? listFolders(currentFolderId.value) : Promise.resolve([]),
      activeNav.value === 'all' ? getFolderPath(currentFolderId.value) : Promise.resolve([])
    ]);

    if(serial!==viewSerial) return;
    const last=queryRes.items[queryRes.items.length-1];
    if(last?.id) pageStarts.set(page.value+1,[last.createdAt,last.id]);
    if(!queryRes.items.length && page.value>1){page.value--;return}
    files.value = queryRes.items;
    totalFiles.value = queryRes.total;
    stats.value = summaryRes;
    folders.value = folderList;
    breadcrumbs.value = pathChain;

    selectedIds.value = [];
    selectedFolderIds.value = [];
  } finally {
    if(serial===viewSerial) loading.value = false;
  }
}

watch([activeNav, currentFolderId], () => {
  page.value = 1;
  void refreshView();
});

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(keyword, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    page.value = 1;
    void refreshView();
  }, 180);
});

watch(page, () => {
  void refreshView();
});

type NavEntry = { nav: NavKey; folderId: number };
const navHistory = ref<NavEntry[]>([{ nav: 'all', folderId: 0 }]);
const navHistoryIndex = ref(0);

function pushNavEntry(nav: NavKey, folderId: number) {
  const cur = navHistory.value[navHistoryIndex.value];
  if (cur && cur.nav === nav && cur.folderId === folderId) return;
  const next = navHistory.value.slice(0, navHistoryIndex.value + 1);
  next.push({ nav, folderId });
  if (next.length > 50) {
    next.shift();
  }
  navHistory.value = next;
  navHistoryIndex.value = next.length - 1;
}

function selectNav(nav: NavKey) {
  const targetFolderId = nav === 'all' ? 0 : currentFolderId.value;
  activeNav.value = nav;
  if (nav === 'all') {
    currentFolderId.value = 0;
  }
  page.value = 1;
  pushNavEntry(nav, targetFolderId);
}

function openFolder(folderId: number) {
  activeNav.value = 'all';
  currentFolderId.value = folderId;
  page.value = 1;
  pushNavEntry('all', folderId);
}

const canGoBack = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    navHistoryIndex.value > 0 ||
    activeNav.value !== 'all' ||
    currentFolderId.value > 0
);

const canGoForward = computed(() => navHistoryIndex.value < navHistory.value.length - 1);

function handleGoBack() {
  if (keyword.value.trim()) {
    keyword.value = '';
    page.value = 1;
    return;
  }
  if (navHistoryIndex.value > 0) {
    navHistoryIndex.value -= 1;
    const entry = navHistory.value[navHistoryIndex.value];
    activeNav.value = entry.nav;
    currentFolderId.value = entry.folderId;
    page.value = 1;
    return;
  }
  if (activeNav.value !== 'all') {
    activeNav.value = 'all';
    currentFolderId.value = 0;
    page.value = 1;
    return;
  }
  if (currentFolderId.value > 0) {
    const parentId =
      breadcrumbs.value.length >= 2
        ? (breadcrumbs.value[breadcrumbs.value.length - 2].id ?? 0)
        : 0;
    openFolder(parentId);
  }
}

function handleGoForward() {
  if (navHistoryIndex.value >= navHistory.value.length - 1) return;
  navHistoryIndex.value += 1;
  const entry = navHistory.value[navHistoryIndex.value];
  activeNav.value = entry.nav;
  currentFolderId.value = entry.folderId;
  page.value = 1;
}

async function handleRefresh() {
  await refreshView();
  showNotice(true, '已刷新文件列表');
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = [];
    selectedFolderIds.value = [];
  } else {
    selectedIds.value = files.value.map((f) => f.id!).filter(Boolean);
    selectedFolderIds.value = folders.value.map((d) => d.id!).filter(Boolean);
  }
}

function toggleRowSelect(id: number) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  } else {
    selectedIds.value = [...selectedIds.value, id];
  }
}

function toggleFolderSelect(id: number) {
  if (selectedFolderIds.value.includes(id)) {
    selectedFolderIds.value = selectedFolderIds.value.filter((x) => x !== id);
  } else {
    selectedFolderIds.value = [...selectedFolderIds.value, id];
  }
}

function triggerLocalUpload() {
  if (!isConfigured.value) {
    settingsOpen.value = true;
    showNotice(false, '请先配置 Telegram Bot Token 与 Chat ID');
    return;
  }
  fileInputRef.value?.click();
}

async function uploadBlobList(entries: Array<{ blob: Blob; name: string; mime: string; sourceUrl?: string }>) {
  if (!isConfigured.value) {
    settingsOpen.value = true;
    showNotice(false, '请先配置 Telegram Bot Token 与 Chat ID');
    return;
  }
  const targetFolderId = activeNav.value === 'all' ? currentFolderId.value : config.value.defaultFolderId || 0;

  for (const entry of entries) {
    const taskId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    upsertTask({
      id: taskId,
      kind: 'upload',
      name: entry.name,
      progress: 0,
      status: 'running',
      detail: '准备分片上传',
      updatedAt: Date.now()
    });
    try {
      await stageUpload({id:taskId,name:entry.name,mime:entry.mime,folderId:targetFolderId,sourceUrl:entry.sourceUrl},entry.blob);
      const saved=await runUpload(taskId,(progress,detail)=>upsertTask({id:taskId,name:entry.name,kind:'upload',status:'running',progress,detail,updatedAt:Date.now()}));
      const chunks=saved.chunks;
      upsertTask({
        id: taskId,
        kind: 'upload',
        name: entry.name,
        progress: 100,
        status: 'done',
        detail: `已分 ${chunks.length} 片完成`,
        updatedAt: Date.now()
      });
      await refreshView();
    } catch (err) {
      upsertTask({
        id: taskId,
        kind: 'upload',
        name: entry.name,
        progress: 0,
        status: 'error',
        error: err instanceof Error ? err.message : '上传失败',
        updatedAt: Date.now()
      });
    }
  }
}

async function handleFileInputChange(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const list = input.files ? Array.from(input.files) : [];
  input.value = '';
  if (list.length === 0) return;
  await uploadBlobList(
    list.map((f) => ({
      blob: f,
      name: f.name,
      mime: f.type || 'application/octet-stream'
    }))
  );
}

function handleWorkspaceDragOver(ev: DragEvent) {
  if (internalDrag.value) {
    draggingOver.value = false;
    return;
  }
  if (ev.dataTransfer?.types?.includes('Files')) {
    draggingOver.value = true;
  }
}

function handleWorkspaceDragLeave(ev: DragEvent) {
  const current = ev.currentTarget as HTMLElement | null;
  const related = ev.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  draggingOver.value = false;
}

async function handleDrop(ev: DragEvent) {
  draggingOver.value = false;
  if (internalDrag.value) {
    internalDrag.value = null;
    dropTargetFolderId.value = null;
    return;
  }
  const dropped = ev.dataTransfer?.files ? Array.from(ev.dataTransfer.files) : [];
  if (dropped.length === 0) return;
  await uploadBlobList(
    dropped.map((f) => ({
      blob: f,
      name: f.name,
      mime: f.type || 'application/octet-stream'
    }))
  );
}

function startDragFile(ev: DragEvent, file: CloudFileRecord) {
  if (activeNav.value === 'trash' || !file.id) {
    ev.preventDefault();
    return;
  }
  const payload = selectedIds.value.includes(file.id)
    ? { fileIds: [...selectedIds.value], folderIds: [...selectedFolderIds.value] }
    : { fileIds: [file.id], folderIds: [] };
  internalDrag.value = payload;
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move';
    ev.dataTransfer.setData('application/x-tgcloud-move', JSON.stringify(payload));
  }
}

function startDragFolder(ev: DragEvent, folder: CloudFolderRecord) {
  if (activeNav.value === 'trash' || !folder.id) {
    ev.preventDefault();
    return;
  }
  const payload = selectedFolderIds.value.includes(folder.id)
    ? { fileIds: [...selectedIds.value], folderIds: [...selectedFolderIds.value] }
    : { fileIds: [], folderIds: [folder.id] };
  internalDrag.value = payload;
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move';
    ev.dataTransfer.setData('application/x-tgcloud-move', JSON.stringify(payload));
  }
}

function endInternalDrag() {
  internalDrag.value = null;
  dropTargetFolderId.value = null;
}

function canDropOnFolder(targetFolderId: number): boolean {
  if (!internalDrag.value) return false;
  if (internalDrag.value.folderIds.includes(targetFolderId)) return false;
  if (targetFolderId === currentFolderId.value) return false;
  return internalDrag.value.fileIds.length > 0 || internalDrag.value.folderIds.length > 0;
}

function handleFolderDragOver(ev: DragEvent, targetFolderId: number) {
  if (!canDropOnFolder(targetFolderId)) return;
  ev.preventDefault();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
  dropTargetFolderId.value = targetFolderId;
}

function handleFolderDragLeave(ev: DragEvent, targetFolderId: number) {
  const current = ev.currentTarget as HTMLElement | null;
  const related = ev.relatedTarget as Node | null;
  if (current && related && current.contains(related)) return;
  if (dropTargetFolderId.value === targetFolderId) {
    dropTargetFolderId.value = null;
  }
}

async function handleFolderDrop(ev: DragEvent, targetFolderId: number) {
  const drag = internalDrag.value;
  if (!drag || !canDropOnFolder(targetFolderId)) return;
  ev.preventDefault();
  ev.stopPropagation();
  internalDrag.value = null;
  dropTargetFolderId.value = null;
  try {
    const movedFilesCount = await moveFiles(drag.fileIds, targetFolderId);
    const movedFoldersCount = await moveFolders(drag.folderIds, targetFolderId);
    const totalMoved = movedFilesCount + movedFoldersCount;
    await refreshView();
    showNotice(true, totalMoved > 0 ? `已移动 ${totalMoved} 项到目标文件夹` : '所选项已在目标文件夹中');
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '移动失败');
  }
}

async function handleUrlUploadSubmit(payload: { url: string; filename?: string }) {
  if (!isConfigured.value) {
    urlModalOpen.value = false;
    settingsOpen.value = true;
    showNotice(false, '请先配置 Telegram Bot Token 与 Chat ID');
    return;
  }
  urlUploading.value = true;
  try {
    const res = await fetch(payload.url);
    if (!res.ok) {
      throw new Error(`抓取资源失败 (${res.status})`);
    }
    const blob = await res.blob();
    const mime = res.headers.get('content-type')?.split(';')[0].trim() || blob.type || 'application/octet-stream';
    const disposition = res.headers.get('content-disposition');
    const name = payload.filename || extractFilenameFromUrl(payload.url, disposition, mime);
    urlModalOpen.value = false;
    await uploadBlobList([{ blob, name, mime, sourceUrl: payload.url }]);
  } catch (err) {
    showNotice(
      false,
      err instanceof Error ? `${err.message}（若目标站拒绝跨域，可在该网页打开插件弹窗直接上传）` : '链接抓取失败'
    );
  } finally {
    urlUploading.value = false;
  }
}

async function handleCreateFolder() {
  const name = window.prompt('请输入新文件夹名称');
  if (!name || !name.trim()) return;
  try {
    await createFolder(currentFolderId.value, name.trim());
    await refreshView();
    showNotice(true, `已创建文件夹「${name.trim()}」`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '创建文件夹失败');
  }
}

const editingTarget = ref<{ kind: 'folder' | 'file'; id: number; originalName: string } | null>(null);
const editingName = ref('');

function startInlineRename(kind: 'folder' | 'file', id: number, currentName: string) {
  editingTarget.value = { kind, id, originalName: currentName };
  editingName.value = currentName;
  void nextTick(() => {
    const input = document.querySelector<HTMLInputElement>('.inline-rename-input');
    if (!input) return;
    input.focus();
    const dotIdx = kind === 'file' ? currentName.lastIndexOf('.') : -1;
    if (dotIdx > 0) {
      input.setSelectionRange(0, dotIdx);
    } else {
      input.select();
    }
  });
}

function cancelInlineRename() {
  editingTarget.value = null;
}

async function commitInlineRename() {
  const target = editingTarget.value;
  if (!target) return;
  editingTarget.value = null;
  const next = editingName.value.trim();
  if (!next || next === target.originalName) return;
  try {
    if (target.kind === 'folder') {
      await renameFolder(target.id, next);
    } else {
      await renameFile(target.id, next);
    }
    await refreshView();
    showNotice(true, `已重命名为「${next}」`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '重命名失败');
  }
}

function handleRenameFolder(folder: CloudFolderRecord) {
  if (!folder.id) return;
  startInlineRename('folder', folder.id, folder.name);
}

async function handleDeleteFolder(folder: CloudFolderRecord) {
  if (!folder.id || !window.confirm(`确认删除空文件夹「${folder.name}」吗？`)) return;
  try {
    await deleteFolder(folder.id);
    await refreshView();
    showNotice(true, `已删除文件夹「${folder.name}」`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '删除文件夹失败');
  }
}

async function openMoveModal(fileIds: number[], folderIds: number[] = []) {
  if (fileIds.length === 0 && folderIds.length === 0) return;
  moveTargetFileIds.value = [...fileIds];
  moveTargetFolderIds.value = [...folderIds];
  allFolders.value = await listAllFolders();
  moveModalOpen.value = true;
}

async function handleMoveConfirm(targetFolderId: number) {
  if (
    movingFiles.value ||
    (moveTargetFileIds.value.length === 0 && moveTargetFolderIds.value.length === 0)
  ) {
    return;
  }
  movingFiles.value = true;
  try {
    const movedFilesCount = await moveFiles(moveTargetFileIds.value, targetFolderId);
    const movedFoldersCount = await moveFolders(moveTargetFolderIds.value, targetFolderId);
    const totalMoved = movedFilesCount + movedFoldersCount;
    moveModalOpen.value = false;
    await refreshView();
    showNotice(true, totalMoved > 0 ? `已移动 ${totalMoved} 项到目标文件夹` : '所选项已在目标文件夹中');
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '移动失败');
  } finally {
    movingFiles.value = false;
  }
}

function openFileContextMenu(ev: MouseEvent, file: CloudFileRecord) {
  if (!file.id) return;
  if (!selectedIds.value.includes(file.id)) {
    selectedIds.value = [file.id];
    selectedFolderIds.value = [];
  }
  ctxMenu.value = {
    visible: true,
    x: ev.clientX,
    y: ev.clientY,
    kind: 'file',
    file
  };
}

function openFolderContextMenu(ev: MouseEvent, folder: CloudFolderRecord) {
  if (!folder.id) return;
  if (!selectedFolderIds.value.includes(folder.id)) {
    selectedIds.value = [];
    selectedFolderIds.value = [folder.id];
  }
  ctxMenu.value = {
    visible: true,
    x: ev.clientX,
    y: ev.clientY,
    kind: 'folder',
    folder
  };
}

const ctxMenuItems = computed<ContextMenuItem[]>(() => {
  if (!ctxMenu.value.visible) return [];
  const isTrash = activeNav.value === 'trash';
  if (selectedCount.value > 1) {
    if (isTrash) {
      return [{ key: 'batch-restore', label: `恢复选中 (${selectedIds.value.length} 项)` }];
    }
    const items: ContextMenuItem[] = [
      { key: 'move-selected', label: `移动到 (${selectedCount.value} 项)` }
    ];
    if (selectedIds.value.length > 0) {
      items.push({
        key: 'batch-trash',
        label: `移入回收站 (${selectedIds.value.length} 项)`,
        danger: true,
        dividerBefore: true
      });
    }
    return items;
  }

  if (ctxMenu.value.kind === 'folder' && ctxMenu.value.folder) {
    return [
      { key: 'open', label: '打开' },
      { key: 'move', label: '移动到' },
      { key: 'rename', label: '重命名' },
      { key: 'delete-folder', label: '删除空文件夹', danger: true, dividerBefore: true }
    ];
  }

  if (ctxMenu.value.kind === 'file' && ctxMenu.value.file) {
    if (isTrash) {
      return [
        { key: 'restore', label: '恢复' },
        { key: 'hard-delete', label: '彻底删除', danger: true, dividerBefore: true }
      ];
    }
    return [
      { key: 'preview', label: '预览' },
      { key: 'download', label: '下载' },
      { key: 'move', label: '移动到' },
      { key: 'rename', label: '重命名' },
      { key: 'trash', label: '删除', danger: true, dividerBefore: true }
    ];
  }

  return [];
});

function handleContextMenuSelect(key: string) {
  const { kind, file, folder } = ctxMenu.value;
  ctxMenu.value.visible = false;
  if (key === 'move-selected') {
    void openMoveModal(selectedIds.value, selectedFolderIds.value);
    return;
  }
  if (key === 'batch-trash') {
    void handleBatchTrash();
    return;
  }
  if (key === 'batch-restore') {
    void handleBatchRestore();
    return;
  }
  if (kind === 'folder' && folder) {
    if (key === 'open') openFolder(folder.id!);
    else if (key === 'move') void openMoveModal([], [folder.id!]);
    else if (key === 'rename') void handleRenameFolder(folder);
    else if (key === 'delete-folder') void handleDeleteFolder(folder);
    return;
  }
  if (kind === 'file' && file) {
    if (key === 'preview') void handlePreview(file);
    else if (key === 'download') void handleDownload(file);
    else if (key === 'move') void openMoveModal([file.id!], []);
    else if (key === 'rename') void handleRenameFile(file);
    else if (key === 'trash') void handleTrashFile(file);
    else if (key === 'restore') void handleRestoreFile(file);
    else if (key === 'hard-delete') void handleHardDelete(file);
  }
}

async function handleCreateFolderInMoveModal(payload: { parentId: number; name: string }) {
  try {
    await createFolder(payload.parentId, payload.name);
    allFolders.value = await listAllFolders();
    await refreshView();
    showNotice(true, `已创建文件夹「${payload.name}」`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '创建文件夹失败');
  }
}

function handleRenameFile(file: CloudFileRecord) {
  if (!file.id) return;
  startInlineRename('file', file.id, file.name);
}

async function handlePreview(file: CloudFileRecord) {
  previewFile.value = file;
  previewError.value = null;

  try {
    const cached = await getCachedPreviewBlob(file);
    if (cached) {
      if (previewFile.value?.id === file.id) {
        previewBlob.value = cached;
        previewLoading.value = false;
      }
      return;
    }
  } catch {
    // Fall back to remote fetch if cache lookup fails.
  }

  previewBlob.value = null;
  previewLoading.value = true;
  try {
    const adapter = new TelegramBotAdapter(config.value);
    const blob = await adapter.downloadChunks(file.chunks, file.mimeType);
    void setCachedPreviewBlob(file, blob).catch(() => {});
    void rememberCover(file, blob).catch(() => {});
    if (previewFile.value?.id === file.id) {
      previewBlob.value = blob;
    }
  } catch (err) {
    if (previewFile.value?.id === file.id) {
      previewError.value = err instanceof Error ? err.message : '拉取文件分片失败';
    }
  } finally {
    if (previewFile.value?.id === file.id) {
      previewLoading.value = false;
    }
  }
}

function handlePreviewPrev() {
  if (!hasPrevPreview.value) return;
  const target = previewImages.value[previewImageIndex.value - 1];
  if (target) void handlePreview(target);
}

function handlePreviewNext() {
  if (!hasNextPreview.value) return;
  const target = previewImages.value[previewImageIndex.value + 1];
  if (target) void handlePreview(target);
}

async function handleSaveEditedFile(payload: {
  file: CloudFileRecord;
  blob: Blob;
  mimeType: string;
}) {
  if (!payload.file.id) return;
  const taskId = `save_${payload.file.id}_${Date.now()}`;
  previewSaving.value = true;
  upsertTask({
    id: taskId,
    kind: 'upload',
    name: payload.file.name,
    progress: 0,
    status: 'running',
    detail: '正在保存修改到 Telegram',
    updatedAt: Date.now()
  });

  try {
    const adapter = new TelegramBotAdapter(config.value);
    const oldChunks = payload.file.chunks || [];
    const newChunks = await adapter.uploadBlob(
      payload.blob,
      payload.file.name,
      payload.mimeType,
      (percent, detail) => {
        upsertTask({
          id: taskId,
          kind: 'upload',
          name: payload.file.name,
          progress: percent,
          status: 'running',
          detail,
          updatedAt: Date.now()
        });
      }
    );

    const updated = await replaceFileChunks(
      payload.file.id,
      newChunks,
      payload.blob.size,
      payload.mimeType
    );

    if (oldChunks.length > 0) {
      await adapter.deleteChunks(oldChunks).catch(() => {});
    }

    if (updated && previewFile.value?.id === payload.file.id) {
      previewFile.value = updated;
      previewBlob.value = payload.blob;
      void setCachedPreviewBlob(updated, payload.blob).catch(() => {});
    }

    upsertTask({
      id: taskId,
      kind: 'upload',
      name: payload.file.name,
      progress: 100,
      status: 'done',
      detail: '文档已更新至 Telegram 云盘',
      updatedAt: Date.now()
    });
    showNotice(true, `已保存「${payload.file.name}」到 Telegram 云盘`);
    await refreshView();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '保存文档失败';
    upsertTask({
      id: taskId,
      kind: 'upload',
      name: payload.file.name,
      progress: 0,
      status: 'error',
      error: msg,
      updatedAt: Date.now()
    });
    showNotice(false, msg);
  } finally {
    previewSaving.value = false;
  }
}

async function handleDownload(file: CloudFileRecord) {
  const taskId = `dl_${file.id}_${Date.now()}`;
  upsertTask({
    id: taskId,
    kind: 'download',
    name: file.name,
    progress: 0,
    status: 'running',
    detail: '准备拉取分片',
    updatedAt: Date.now()
  });
  try {
    const adapter = new TelegramBotAdapter(config.value);
    const blob = await adapter.downloadChunks(file.chunks, file.mimeType, (percent, detail) => {
      upsertTask({
        id: taskId,
        kind: 'download',
        name: file.name,
        progress: percent,
        status: 'running',
        detail,
        updatedAt: Date.now()
      });
    });
    void rememberCover(file,blob).catch(()=>{});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    upsertTask({
      id: taskId,
      kind: 'download',
      name: file.name,
      progress: 100,
      status: 'done',
      detail: '合并下载完成',
      updatedAt: Date.now()
    });
  } catch (err) {
    upsertTask({
      id: taskId,
      kind: 'download',
      name: file.name,
      progress: 0,
      status: 'error',
      error: err instanceof Error ? err.message : '下载失败',
      updatedAt: Date.now()
    });
  }
}

async function handleTrashFile(file: CloudFileRecord) {
  await trashFile(file.id!);
  await refreshView();
}

async function handleRestoreFile(file: CloudFileRecord) {
  await restoreFile(file.id!);
  await refreshView();
}

function remoteParts(file:CloudFileRecord){
  return file.coverMessageId ? [...file.chunks,{index:0,messageId:file.coverMessageId,fileId:file.thumbFileId!,size:0}] : file.chunks;
}
const deleting = ref(false);

async function deleteFromDrive(file: CloudFileRecord, adapter: TelegramBotAdapter) {
  await adapter.deleteChunks(remoteParts(file));
  await permanentlyDeleteFile(file.id!);
}
async function handleHardDelete(file: CloudFileRecord) {
  if (deleting.value || !window.confirm(`确认彻底删除「${file.name}」及其在 Telegram 私有频道中的文件吗？`)) return;
  deleting.value = true;
  try {
    await deleteFromDrive(file, new TelegramBotAdapter(await getConfig()));
    await refreshView();
    showNotice(true, `已彻底删除「${file.name}」`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '删除失败，文件保留在回收站');
  } finally {
    deleting.value = false;
  }
}

async function handleBatchTrash() {
  for (const id of selectedIds.value) {
    await trashFile(id);
  }
  await refreshView();
}

async function handleBatchRestore() {
  for (const id of selectedIds.value) {
    await restoreFile(id);
  }
  await refreshView();
}

async function handleEmptyTrash() {
  if (deleting.value || !window.confirm('确认清空回收站，并删除这些文件在 Telegram 私有频道中的副本吗？')) return;
  deleting.value = true;
  try {
    const adapter = new TelegramBotAdapter(await getConfig());
    const trashed = await listTrashedFiles();
    let deleted = 0;
    let failure = '';
    for (const item of trashed) {
      try {
        await deleteFromDrive(item, adapter);
        deleted++;
      } catch (err) {
        failure ||= err instanceof Error ? err.message : 'Telegram 删除失败';
      }
    }
    await refreshView();
    const remaining = trashed.length - deleted;
    if (remaining) showNotice(false, `已删除 ${deleted} 项，${remaining} 项仍在回收站。 ${failure}`);
    else showNotice(true, `已清空回收站（共 ${deleted} 项）`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '清空回收站失败');
  } finally {
    deleting.value = false;
  }
}

async function handleExportSnapshot() {
  const snap = await exportSnapshot();
  const json = JSON.stringify(snap, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tg-cloud-index-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  if (isConfigured.value) {
    try {
      const adapter = new TelegramBotAdapter(config.value);
      const syncRes = await adapter.syncIndexToTelegram(json);
      const nextCfg = await saveConfig({
        lastSyncAt: Date.now(),
        lastSyncFileId: syncRes.fileId
      });
      config.value = nextCfg;
      showNotice(true, '已导出本地索引快照，并同步备份至 Telegram 私有频道');
      return;
    } catch (err) {
      showNotice(
        false,
        `已下载本地索引 JSON，但同步 TG 频道失败：${err instanceof Error ? err.message : '未知错误'}`
      );
      return;
    }
  }
  showNotice(true, '已导出本地索引快照 JSON');
}

function triggerImportSnapshot() {
  snapshotInputRef.value?.click();
}

async function handleImportSnapshotFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const res = await importSnapshot(parsed);
    await refreshView();
    showNotice(true, `导入完成：新增 ${res.addedFolders} 个文件夹、${res.addedFiles} 个文件`);
  } catch (err) {
    showNotice(false, err instanceof Error ? err.message : '导入快照失败');
  }
}

function handleRuntimeBroadcast(message: TransferBroadcastMessage) {
  if (message?.type === 'TRANSFER_TASK_UPDATE' && message.task) {
    upsertTask(message.task);
    if (message.task.status === 'done') {
      void refreshView();
    }
  }
}

function clearOnboardingQuery() {
  if (typeof window !== 'undefined' && window.location.search.includes('onboarding=')) {
    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }
}

function handleOnboardingComplete() {
  forceOnboarding.value = false;
  wizardSkipped.value = true;
  clearOnboardingQuery();
  showNotice(true, '配置完成，欢迎使用 TG Cloud Drive！');
  void refreshView();
}

function handleOnboardingSkip() {
  forceOnboarding.value = false;
  wizardSkipped.value = true;
  clearOnboardingQuery();
}

function openOnboarding() {
  wizardSkipped.value = false;
  forceOnboarding.value = true;
}

function openGuidePage() {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('guide.html') });
  } else {
    window.open('guide.html', '_blank', 'noopener');
  }
}

const THEME_STORAGE_KEY = 'tg_cloud_theme_v1';
const isDark = ref(false);

function applyTheme(dark: boolean) {
  isDark.value = dark;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', dark);
  }
}

async function loadSavedTheme() {
  let saved: string | null = null;
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const res = await chrome.storage.local.get(THEME_STORAGE_KEY);
      if (typeof res[THEME_STORAGE_KEY] === 'string') saved = res[THEME_STORAGE_KEY];
    }
  } catch {
    // Fallback to localStorage below.
  }
  if (!saved && typeof localStorage !== 'undefined') {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  }
  applyTheme(saved === 'dark');
}

async function toggleDarkMode() {
  const next = !isDark.value;
  applyTheme(next);
  const value = next ? 'dark' : 'light';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    }
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [THEME_STORAGE_KEY]: value });
    }
  } catch {
    // Ignore persistence failure.
  }
}

onMounted(async () => {
  await loadSavedTheme();
  for (const job of await db.jobs.toArray()) upsertTask({id:job.id,kind:'upload',name:job.name,status:'error',progress:0,error:job.sending!==null?'分片结果待核实':'可继续上传',updatedAt:Date.now()});
  if (typeof window !== 'undefined' && window.location.search.includes('onboarding=1')) {
    forceOnboarding.value = true;
  }
  config.value = await getConfig();
  unsubscribeCfg = subscribeConfig((next) => {
    config.value = next;
  });
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener(handleRuntimeBroadcast);
  }
  await refreshView();
});

onBeforeUnmount(() => {
  unsubscribeCfg?.();
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.removeListener(handleRuntimeBroadcast);
  }
});
</script>

<template>
  <div class="drive-shell">
    <!-- Top Bar -->
    <header class="top-header">
      <div class="h-row">
        <div class="brand-logo">TG</div>
        <span class="brand-name">TG Cloud Drive</span>
        <span class="version-pill">v{{ APP_VERSION }}</span>
        <div class="h-row top-nav-bar">
          <ToolbarIconButton
            icon="previous"
            label="后退"
            :disabled="!canGoBack"
            @click="handleGoBack"
          />
          <ToolbarIconButton
            icon="next"
            label="前进"
            :disabled="!canGoForward"
            @click="handleGoForward"
          />
          <ToolbarIconButton
            icon="refresh"
            label="刷新列表"
            :disabled="loading"
            @click="handleRefresh"
          />
          <el-input
            v-model="keyword"
            clearable
            class="top-search-input"
            placeholder="搜索文件名..."
          />
        </div>
      </div>

      <div class="h-row">
        <ToolbarIconButton
          :icon="isConfigured ? 'connected' : 'disconnected'"
          :label="isConfigured ? 'Telegram 私有频道已绑定' : '未配置 Telegram Bot'"
          :success="isConfigured"
          :warn="!isConfigured"
          @click="settingsOpen = true"
        />
        <ToolbarIconButton icon="onboarding" label="新手引导" @click="openOnboarding" />
        <ToolbarIconButton icon="guide" label="使用教程" @click="openGuidePage" />
        <ToolbarIconButton icon="import" label="导入索引" @click="triggerImportSnapshot" />
        <ToolbarIconButton icon="settings" label="存储配置" @click="settingsOpen = true" />
        <ToolbarIconButton
          :icon="isDark ? 'sun' : 'moon'"
          :label="isDark ? '切换浅色模式' : '切换暗黑模式'"
          @click="toggleDarkMode"
        />
      </div>
    </header>

    <!-- Main Body -->
    <div class="main-body">
      <!-- Left Sidebar -->
      <aside class="sidebar">
        <div class="nav-list">
          <button
            v-for="key in (['all', 'image', 'document', 'video', 'audio', 'other', 'trash'] as NavKey[])"
            :key="key"
            type="button"
            class="ctl-btn nav-item"
            :title="CATEGORY_LABELS[key]" :aria-label="CATEGORY_LABELS[key]"
            :class="{ 'nav-active': activeNav === key }"
            @click="selectNav(key)"
          >
            <span class="h-row nav-left">
              <FileIcon :kind="key" :size="16" />
              <span class="nav-label">{{ CATEGORY_LABELS[key] }}</span>
            </span>
            <span class="nav-count">
              {{ key === 'trash' ? stats.trash : stats[key] }}
            </span>
          </button>
        </div>

        <div class="pool-card">
          <div class="account-head">
            <div class="account-info">
              <span class="account-dot" :class="isConfigured ? 'dot-ok' : 'dot-warn'" />
              <span class="account-name" :title="telegramAccountName">{{ telegramAccountName }}</span>
            </div>
            <ToolbarIconButton
              icon="settings"
              label="账号与云存储设置"
              tip-placement="top"
              @click="accountModalOpen = true"
            />
          </div>
          <div class="pool-row">
            <span class="pool-name">Telegram 频道</span>
            <span class="pool-cap">∞ 无限</span>
          </div>
          <div class="pool-bar-track">
            <div class="pool-bar-fill" :style="{ width: stats.all > 0 ? '24%' : '6%' }" />
          </div>
          <div class="pool-meta">
            已索引 {{ stats.all }} 个文件 · {{ formatBytes(stats.totalBytes) }}
          </div>
        </div>
      </aside>

      <!-- Right Workspace -->
      <OnboardingWizard
        v-if="showOnboarding"
        :config="config"
        @updated="(next) => (config = next)"
        @complete="handleOnboardingComplete"
        @skip="handleOnboardingSkip"
      />
      <main
        v-else
        class="workspace"
        @dragover="handleWorkspaceDragOver"
        @dragleave="handleWorkspaceDragLeave"
        @drop.prevent="handleDrop"
      >
        <!-- Toolbar -->
        <div class="toolbar">
          <div class="h-row toolbar-left">
            <button
              v-if="activeNav !== 'trash'"
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="triggerLocalUpload"
            >
              上传文件
            </button>
            <button
              v-if="activeNav === 'all'"
              type="button"
              class="ctl-btn"
              @click="handleCreateFolder"
            >
              新建文件夹
            </button>
            <button
              v-if="activeNav !== 'trash'"
              type="button"
              class="ctl-btn"
              @click="urlModalOpen = true"
            >
              链接上传
            </button>
            <button
              v-if="activeNav !== 'trash'"
              type="button"
              class="ctl-btn"
              @click="handleExportSnapshot"
            >
              备份索引
            </button>
            <button
              v-if="activeNav === 'trash'"
              type="button"
              class="ctl-btn ctl-btn-danger"
              :disabled="stats.trash === 0 || deleting"
              @click="handleEmptyTrash"
            >
              清空回收站
            </button>
          </div>

          <div class="h-row toolbar-right">
            <ToolbarIconButton icon="list" label="列表视图" :pressed="viewMode === 'list'" @click="viewMode = 'list'" />
            <ToolbarIconButton icon="grid" label="网格视图" :pressed="viewMode === 'grid'" @click="viewMode = 'grid'" />
            <div class="h-row pager" role="group" aria-label="分页">
              <ToolbarIconButton icon="first" label="返回首页" :disabled="page <= 1" @click="page = 1" />
              <ToolbarIconButton icon="previous" label="上一页" :disabled="page <= 1" @click="page = Math.max(1, page - 1)" />
              <span class="ctl-label page-text">{{ page }} / {{ totalPages }}</span>
              <ToolbarIconButton icon="next" label="下一页" :disabled="page >= totalPages" @click="page = Math.min(totalPages, page + 1)" />
            </div>
          </div>
        </div>

        <!-- Breadcrumb & Batch Bar -->
        <div class="sub-bar">
          <div class="h-row breadcrumb-row">
            <template v-if="activeNav === 'all' && !keyword.trim()">
              <button
                type="button"
                class="ctl-btn crumb-btn"
                :class="{ 'folder-drop-target': dropTargetFolderId === 0 }"
                @click="openFolder(0)"
                @dragover="handleFolderDragOver($event, 0)"
                @dragleave="handleFolderDragLeave($event, 0)"
                @drop="handleFolderDrop($event, 0)"
              >
                全部文件
              </button>
              <template v-for="item in breadcrumbs" :key="item.id">
                <span class="crumb-sep">/</span>
                <button
                  type="button"
                  class="ctl-btn crumb-btn"
                  :class="{ 'folder-drop-target': dropTargetFolderId === item.id }"
                  @click="openFolder(item.id!)"
                  @dragover="handleFolderDragOver($event, item.id!)"
                  @dragleave="handleFolderDragLeave($event, item.id!)"
                  @drop="handleFolderDrop($event, item.id!)"
                >
                  {{ item.name }}
                </button>
              </template>
            </template>
            <span v-else class="ctl-label">
              {{ keyword.trim() ? `搜索「${keyword.trim()}」` : CATEGORY_LABELS[activeNav] }}（共 {{ totalFiles }} 项）
            </span>
          </div>

          <div v-if="selectedCount > 0" class="h-row sub-batch-actions">
            <ToolbarIconButton
              v-if="activeNav !== 'trash'"
              icon="move"
              label="移动到文件夹"
              @click="openMoveModal(selectedIds, selectedFolderIds)"
            />
            <ToolbarIconButton
              v-if="activeNav !== 'trash' && selectedIds.length > 0"
              icon="delete"
              label="批量移入回收站"
              danger
              @click="handleBatchTrash"
            />
            <ToolbarIconButton
              v-else-if="activeNav === 'trash' && selectedIds.length > 0"
              icon="restore"
              label="批量恢复"
              @click="handleBatchRestore"
            />
          </div>
        </div>

        <!-- File Content Area -->
        <div class="content-scroll">
          <div v-if="draggingOver" class="drop-overlay">
            释放文件立即分片上传至 Telegram 私有频道
          </div>

          <div v-if="loading && files.length === 0 && folders.length === 0" class="empty-box">
            <LoadingSpinner label="正在加载云盘数据..." />
          </div>

          <div v-else-if="files.length === 0 && folders.length === 0" class="empty-box">
            <div class="empty-title">暂无文件</div>
            <div class="empty-desc">
              可直接拖拽本地文件到此处上传，或点击浏览器右上角插件图标一键嗅探并转存网页图片、视频与文档。
            </div>
          </div>

          <!-- List View -->
          <div v-else-if="viewMode === 'list'" class="file-table">
            <div class="table-row table-head">
              <div class="col-check">
                <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
              </div>
              <div class="col-name">
                <span>文件名</span>
                <span v-if="selectedCount > 0" class="grid-selected-meta">
                  已选中 {{ selectedCount }} 个文件/文件夹
                </span>
              </div>
              <div class="col-size">大小</div>
              <div class="col-type">类型</div>
              <div class="col-time">时间</div>
              <div class="col-ops">操作</div>
            </div>

            <!-- Folders -->
            <div
              v-for="folder in folders"
              :key="`dir_${folder.id}`"
              class="table-row folder-row"
              :class="{
                'row-selected': selectedFolderIds.includes(folder.id!),
                'folder-drop-target': dropTargetFolderId === folder.id
              }"
              draggable="true"
              @dragstart="startDragFolder($event, folder)"
              @dragend="endInternalDrag"
              @dragover="handleFolderDragOver($event, folder.id!)"
              @dragleave="handleFolderDragLeave($event, folder.id!)"
              @drop="handleFolderDrop($event, folder.id!)"
              @contextmenu.prevent="openFolderContextMenu($event, folder)"
            >
              <div class="col-check">
                <input
                  type="checkbox"
                  :checked="selectedFolderIds.includes(folder.id!)"
                  @change="toggleFolderSelect(folder.id!)"
                />
              </div>
              <div class="col-name clickable-name" @click="openFolder(folder.id!)">
                <FileIcon kind="folder" :size="20" class="row-icon" />
                <input
                  v-if="editingTarget?.kind === 'folder' && editingTarget.id === folder.id"
                  v-model="editingName"
                  type="text"
                  class="ctl-input inline-rename-input"
                  @click.stop
                  @blur="commitInlineRename"
                  @keydown.enter.prevent="commitInlineRename"
                  @keydown.esc.prevent="cancelInlineRename"
                />
                <span v-else class="name-text">{{ folder.name }}</span>
              </div>
              <div class="col-size">-</div>
              <div class="col-type">文件夹</div>
              <div class="col-time">{{ formatDateTime(folder.updatedAt) }}</div>
              <div class="col-ops h-row">
                <ToolbarIconButton icon="open" label="打开" @click="openFolder(folder.id!)" />
                <ToolbarIconButton icon="move" label="移动到" @click="openMoveModal([], [folder.id!])" />
                <ToolbarIconButton icon="rename" label="重命名" @click="handleRenameFolder(folder)" />
                <ToolbarIconButton icon="delete" label="删除空文件夹" danger @click="handleDeleteFolder(folder)" />
              </div>
            </div>

            <!-- Files -->
            <div
              v-for="file in files"
              :key="`file_${file.id}`"
              class="table-row"
              :class="{ 'row-selected': selectedIds.includes(file.id!) }"
              :draggable="activeNav !== 'trash'"
              @dragstart="startDragFile($event, file)"
              @dragend="endInternalDrag"
              @contextmenu.prevent="openFileContextMenu($event, file)"
            >
              <div class="col-check">
                <input
                  type="checkbox"
                  :checked="selectedIds.includes(file.id!)"
                  @change="toggleRowSelect(file.id!)"
                />
              </div>
              <div class="col-name clickable-name" @click="handlePreview(file)">
                <FileIcon
                  :kind="file.category"
                  :filename="file.name"
                  :mime-type="file.mimeType"
                  :size="20"
                  class="row-icon"
                />
                <input
                  v-if="editingTarget?.kind === 'file' && editingTarget.id === file.id"
                  v-model="editingName"
                  type="text"
                  class="ctl-input inline-rename-input"
                  @click.stop
                  @blur="commitInlineRename"
                  @keydown.enter.prevent="commitInlineRename"
                  @keydown.esc.prevent="cancelInlineRename"
                />
                <span v-else class="name-text" :title="file.name">{{ file.name }}</span>
                <span v-if="file.chunks.length > 1" class="chunk-tag">
                  {{ file.chunks.length }}片
                </span>
              </div>
              <div class="col-size">{{ formatBytes(file.size) }}</div>
              <div class="col-type">{{ FILE_TYPE_TEXT[file.category] }}</div>
              <div class="col-time">{{ formatDateTime(file.createdAt) }}</div>
              <div class="col-ops h-row">
                <template v-if="activeNav !== 'trash'">
                  <ToolbarIconButton icon="preview" label="预览" @click="handlePreview(file)" />
                  <ToolbarIconButton icon="download" label="下载" @click="handleDownload(file)" />
                  <ToolbarIconButton icon="move" label="移动到" @click="openMoveModal([file.id!])" />
                  <ToolbarIconButton icon="rename" label="重命名" @click="handleRenameFile(file)" />
                  <ToolbarIconButton icon="delete" label="删除" danger @click="handleTrashFile(file)" />
                </template>
                <template v-else>
                  <ToolbarIconButton
                    icon="restore"
                    label="恢复"
                    primary
                    :disabled="deleting"
                    @click="handleRestoreFile(file)"
                  />
                  <ToolbarIconButton
                    icon="purge"
                    label="彻底删除"
                    danger
                    :disabled="deleting"
                    @click="handleHardDelete(file)"
                  />
                </template>
              </div>
            </div>
          </div>

          <!-- Grid View -->
          <div v-else class="grid-section">
            <div class="grid-head">
              <label class="ctl-label grid-select-all">
                <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
                <span>全选</span>
              </label>
              <span v-if="selectedCount > 0" class="grid-selected-meta">
                已选中 {{ selectedCount }} 个文件/文件夹
              </span>
            </div>
            <div class="grid-wrap">
            <div
              v-for="folder in folders"
              :key="`gdir_${folder.id}`"
              class="grid-card"
              :class="{
                'grid-card-selected': selectedFolderIds.includes(folder.id!),
                'folder-drop-target': dropTargetFolderId === folder.id
              }"
              draggable="true"
              @dragstart="startDragFolder($event, folder)"
              @dragend="endInternalDrag"
              @dragover="handleFolderDragOver($event, folder.id!)"
              @dragleave="handleFolderDragLeave($event, folder.id!)"
              @drop="handleFolderDrop($event, folder.id!)"
              @contextmenu.prevent="openFolderContextMenu($event, folder)"
            >
              <label class="grid-check-wrap" @click.stop>
                <input
                  type="checkbox"
                  :checked="selectedFolderIds.includes(folder.id!)"
                  @change="toggleFolderSelect(folder.id!)"
                />
              </label>
              <div class="grid-icon-box dir-box" @click="openFolder(folder.id!)">
                <FileIcon kind="folder" :size="38" />
              </div>
              <input
                v-if="editingTarget?.kind === 'folder' && editingTarget.id === folder.id"
                v-model="editingName"
                type="text"
                class="ctl-input inline-rename-input grid-rename-input"
                @click.stop
                @blur="commitInlineRename"
                @keydown.enter.prevent="commitInlineRename"
                @keydown.esc.prevent="cancelInlineRename"
              />
              <div v-else class="grid-title" :title="folder.name" @click="openFolder(folder.id!)">
                {{ folder.name }}
              </div>
              <div class="grid-sub">文件夹</div>
              <div class="h-row grid-actions">
                <ToolbarIconButton icon="open" label="打开" @click="openFolder(folder.id!)" />
                <ToolbarIconButton icon="move" label="移动到" @click="openMoveModal([], [folder.id!])" />
                <ToolbarIconButton icon="rename" label="重命名" @click="handleRenameFolder(folder)" />
                <ToolbarIconButton icon="delete" label="删除空文件夹" danger @click="handleDeleteFolder(folder)" />
              </div>
            </div>

            <div
              v-for="file in files"
              :key="`gfile_${file.id}`"
              class="grid-card"
              :class="{ 'grid-card-selected': selectedIds.includes(file.id!) }"
              :draggable="activeNav !== 'trash'"
              @dragstart="startDragFile($event, file)"
              @dragend="endInternalDrag"
              @contextmenu.prevent="openFileContextMenu($event, file)"
            >
              <label class="grid-check-wrap" @click.stop>
                <input
                  type="checkbox"
                  :checked="selectedIds.includes(file.id!)"
                  @change="toggleRowSelect(file.id!)"
                />
              </label>
              <div
                class="grid-icon-box"
                :class="[`type-${file.category}`, `fmt-${resolveFileIconVariant(file.category, file.name, file.mimeType)}`]"
                @click="handlePreview(file)"
              >
                <GridCover :file="file" />
              </div>
              <input
                v-if="editingTarget?.kind === 'file' && editingTarget.id === file.id"
                v-model="editingName"
                type="text"
                class="ctl-input inline-rename-input grid-rename-input"
                @click.stop
                @blur="commitInlineRename"
                @keydown.enter.prevent="commitInlineRename"
                @keydown.esc.prevent="cancelInlineRename"
              />
              <div v-else class="grid-title" :title="file.name" @click="handlePreview(file)">
                {{ file.name }}
              </div>
              <div class="grid-sub">{{ formatBytes(file.size) }}</div>
              <div class="h-row grid-actions">
                <template v-if="activeNav !== 'trash'">
                  <ToolbarIconButton icon="preview" label="预览" @click="handlePreview(file)" />
                  <ToolbarIconButton icon="download" label="下载" @click="handleDownload(file)" />
                  <ToolbarIconButton icon="move" label="移动到" @click="openMoveModal([file.id!])" />
                  <ToolbarIconButton icon="rename" label="重命名" @click="handleRenameFile(file)" />
                  <ToolbarIconButton icon="delete" label="删除" danger @click="handleTrashFile(file)" />
                </template>
                <template v-else>
                  <ToolbarIconButton
                    icon="restore"
                    label="恢复"
                    primary
                    :disabled="deleting"
                    @click="handleRestoreFile(file)"
                  />
                  <ToolbarIconButton
                    icon="purge"
                    label="彻底删除"
                    danger
                    :disabled="deleting"
                    @click="handleHardDelete(file)"
                  />
                </template>
              </div>
            </div>
          </div>
          </div>
        </div>
      </main>
    </div>

    <!-- Hidden file inputs -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      class="hidden-input"
      @change="handleFileInputChange"
    />
    <input
      ref="snapshotInputRef"
      type="file"
      accept=".json,application/json"
      class="hidden-input"
      @change="handleImportSnapshotFile"
    />

    <!-- Drawers & Modals -->
    <SettingsDrawer
      :visible="settingsOpen"
      :config="config"
      :folders="allFolders"
      @close="settingsOpen = false"
      @updated="(next) => (config = next)"
    />

    <AccountSettingsModal
      :visible="accountModalOpen"
      :config="config"
      :stats="stats"
      :page-size="pageSize"
      :view-mode="viewMode"
      @close="accountModalOpen = false"
      @updated="(next) => (config = next)"
      @export-snapshot="handleExportSnapshot"
      @import-snapshot="triggerImportSnapshot"
      @update-pagination="(p) => { pageSize = p.pageSize; viewMode = p.viewMode; page = 1; void refreshView(); }"
      @notify="(n) => showNotice(n.ok, n.text)"
    />

    <UrlUploadModal
      :visible="urlModalOpen"
      :uploading="urlUploading"
      @close="urlModalOpen = false"
      @submit="handleUrlUploadSubmit"
    />

    <MoveFolderModal
      :visible="moveModalOpen"
      :folders="allFolders"
      :item-count="moveTargetFileIds.length + moveTargetFolderIds.length"
      :current-folder-id="currentFolderId"
      :exclude-folder-ids="moveTargetFolderIds"
      :moving="movingFiles"
      @close="moveModalOpen = false"
      @confirm="handleMoveConfirm"
      @create-folder="handleCreateFolderInMoveModal"
    />

    <ContextMenu
      :visible="ctxMenu.visible"
      :x="ctxMenu.x"
      :y="ctxMenu.y"
      :items="ctxMenuItems"
      @select="handleContextMenuSelect"
      @close="ctxMenu.visible = false"
    />

    <PreviewModal
      :file="previewFile"
      :blob="previewBlob"
      :loading="previewLoading"
      :saving="previewSaving"
      :error="previewError"
      :has-prev="hasPrevPreview"
      :has-next="hasNextPreview"
      :nav-index="previewImageIndex"
      :nav-total="previewImages.length"
      @close="previewFile = null"
      @prev="handlePreviewPrev"
      @next="handlePreviewNext"
      @download="handleDownload"
      @save-edited="handleSaveEditedFile"
    />

    <TransferToast @pause="id => db.jobs.update(id,{paused:true})" @resume="resumeUpload" :tasks="tasks" @dismiss="dismissTask" />

    <Transition name="notice-pill">
      <div
        v-if="notice"
        class="notice-pill"
        :class="notice.ok ? 'notice-ok' : 'notice-err'"
        role="status"
        aria-live="polite"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          class="notice-icon"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            :fill="notice.ok ? '#10b981' : '#ef4444'"
          />
          <path
            v-if="notice.ok"
            d="m8.5 12.2 2.4 2.4 4.8-5"
            stroke="#ffffff"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            v-else
            d="M12 8v4.5M12 15.8h.01"
            stroke="#ffffff"
            stroke-width="2.2"
            stroke-linecap="round"
          />
        </svg>
        <span class="notice-text">{{ notice.text }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.drive-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--tg-shell-bg);
}

.top-header {
  min-height: 50px;
  padding: 10px 10px 0 10px;
  background: var(--tg-surface);
  border-bottom: 1px solid var(--tg-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.top-header > .h-row {
  flex-wrap: wrap;
}

.top-header > .h-row > * {
  margin-bottom: 10px;
}

.brand-logo {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  font-weight: 700;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--tg-text-strong);
}

.version-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #eff6ff;
  color: #1d4ed8;
}

.top-nav-bar {
  margin-left: 10px;
}

.top-search-input {
  width: 240px;
  --el-input-height: 30px;
}

.conn-pill {
  height: 30px;
  display: inline-flex;
  align-items: center;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 12px;
}

.conn-ok {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}

.conn-warn {
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
}

.main-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.sidebar {
  width: 210px;
  flex-shrink: 0;
  background: var(--tg-surface);
  border-right: 1px solid var(--tg-border);
  padding: 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow-y: auto;
}

.nav-list {
  display: flex;
  flex-direction: column;
}

.nav-item {
  width: 100%;
  justify-content: space-between;
  margin-bottom: 10px;
  border-color: transparent;
  background: transparent;
}

.nav-item:last-child {
  margin-bottom: 0;
}

.nav-item:hover {
  background: var(--tg-hover);
  border-color: transparent;
}

.nav-active {
  background: var(--tg-active-bg) !important;
  color: var(--tg-active-text) !important;
  font-weight: 600;
}

.nav-count {
  font-size: 11px;
  color: var(--tg-text-muted);
}

.pool-card {
  background: var(--tg-surface-subtle);
  border: 1px solid var(--tg-border);
  border-radius: 8px;
  padding: 10px;
  margin-top: 10px;
}

.account-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.account-info {
  display: flex;
  align-items: center;
  min-width: 0;
  flex: 1;
  margin-right: 8px;
}

.account-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex-shrink: 0;
  margin-right: 6px;
}

.dot-ok {
  background: #10b981;
}

.dot-warn {
  background: #f59e0b;
}

.account-name {
  font-weight: 600;
  color: var(--tg-text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pool-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.pool-name {
  font-weight: 600;
  color: #0284c7;
}

.pool-cap {
  font-weight: 600;
  color: #059669;
}

.pool-meta {
  font-size: 11px;
  color: #6b7280;
}

.pool-bar-track {
  height: 6px;
  border-radius: 999px;
  background: #e5e7eb;
  overflow: hidden;
  margin-bottom: 6px;
}

.pool-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #06a7ff, #2563eb);
}

.pool-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 8px 0;
}

.pool-upcoming-title {
  font-size: 11px;
  font-weight: 600;
  color: #6b7280;
  margin-bottom: 4px;
}

.pool-upcoming-item {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 2px;
}

.workspace {
  flex: 1;
  min-width: 0;
  padding: 10px;
  display: flex;
  flex-direction: column;
  background: var(--tg-surface);
  position: relative;
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 0;
}

.toolbar-left,
.toolbar-right {
  flex-wrap: wrap;
  margin-bottom: 0;
}

.toolbar-left > *,
.toolbar-right > * {
  margin-bottom: 10px;
}

.search-input {
  width: 170px;
}

.pager { flex-shrink: 0; }

.page-text {
  white-space: nowrap;
  padding: 0 4px;
}

.notice-pill {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--tg-surface);
  border: 1px solid var(--tg-border);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.22);
  font-size: 13px;
  font-weight: 500;
  color: var(--tg-text-strong);
  pointer-events: none;
  max-width: min(520px, 90vw);
}

.notice-icon {
  flex-shrink: 0;
  margin-right: 8px;
}

.notice-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.notice-ok {
  border-color: #d1fae5;
  color: #065f46;
}

.notice-err {
  border-color: #fecdd3;
  color: #9f1239;
}

.notice-pill-enter-active,
.notice-pill-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.notice-pill-enter-from,
.notice-pill-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

.inline-rename-input {
  height: 24px;
  padding: 0 6px;
  font-size: 12px;
  border-color: #0284c7;
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.16);
  width: 100%;
  min-width: 0;
}

.grid-rename-input {
  margin-bottom: 4px;
}

.sub-bar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex-wrap: wrap;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--tg-border);
  margin-bottom: 10px;
  min-height: 40px;
}

.sub-batch-actions {
  margin-left: 10px;
  padding-left: 10px;
  border-left: 1px solid var(--tg-border);
}

.grid-head {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 10px;
  border-bottom: 1px solid var(--tg-border-subtle);
  margin-bottom: 10px;
  background: var(--tg-surface-head);
  border-radius: 6px;
}

.grid-select-all {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  font-size: 12px;
  color: var(--tg-text);
}

.grid-select-all input {
  margin: 0 8px 0 0;
}

.grid-selected-meta {
  margin-left: 12px;
  font-size: 12px;
  color: var(--tg-text-muted);
}

.breadcrumb-row {
  flex-wrap: wrap;
}

.crumb-btn {
  padding: 0 8px;
}

.crumb-sep {
  color: #9ca3af;
}

.content-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
}

.drop-overlay {
  position: absolute;
  inset: 0;
  background: rgba(6, 167, 255, 0.12);
  border: 2px dashed #06a7ff;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 600;
  color: #0284c7;
  z-index: 20;
}

.empty-box {
  padding: 48px 20px;
  text-align: center;
  color: #6b7280;
}

.empty-title {
  font-size: 15px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}

.empty-desc {
  max-width: 460px;
  margin: 0 auto;
  line-height: 1.6;
}

.file-table {
  display: flex;
  flex-direction: column;
  min-width: 720px;
}

.table-row {
  display: flex;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid var(--tg-border-subtle);
}

.table-row:hover {
  background: var(--tg-surface-subtle);
}

.table-row.row-selected {
  background: var(--tg-active-bg);
}

.folder-drop-target {
  background: var(--tg-active-bg) !important;
  outline: 2px dashed #06a7ff;
  outline-offset: -2px;
}

.table-head {
  background: var(--tg-surface-head);
  font-weight: 600;
  color: var(--tg-text-label);
  border-bottom: 1px solid var(--tg-border);
}

.col-check {
  width: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.col-name {
  flex: 1;
  min-width: 180px;
  display: flex;
  align-items: center;
  margin-right: 10px;
  overflow: hidden;
}

.clickable-name {
  cursor: pointer;
}

.name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #111827;
}

.clickable-name:hover .name-text {
  color: #06a7ff;
}

.row-icon {
  margin-right: 10px;
}

.badge-folder,
.badge-type {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  margin-right: 10px;
  flex-shrink: 0;
}

.badge-folder {
  background: #fef3c7;
  color: #b45309;
}

.badge-type.type-image {
  background: #dcfce7;
  color: #15803d;
}

.badge-type.type-video {
  background: #ede9fe;
  color: #6d28d9;
}

.badge-type.type-document {
  background: #dbeafe;
  color: #1d4ed8;
}

.badge-type.type-audio {
  background: #fae8ff;
  color: #a21caf;
}

.badge-type.type-other {
  background: #f3f4f6;
  color: #4b5563;
}

.chunk-tag {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 8px;
  background: #f3f4f6;
  color: #6b7280;
  font-size: 10px;
  flex-shrink: 0;
}

.col-size {
  width: 90px;
  flex-shrink: 0;
  color: var(--tg-text-muted);
}

.col-type {
  width: 72px;
  flex-shrink: 0;
  color: var(--tg-text-muted);
}

.col-time {
  width: 130px;
  flex-shrink: 0;
  color: var(--tg-text-muted);
}

.col-ops {
  width: 190px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.grid-select-all {
  cursor: pointer;
}

.grid-select-all input {
  margin-right: 6px;
}

.grid-wrap {
  display: flex;
  flex-wrap: wrap;
}

.grid-card {
  position: relative;
  width: 210px;
  border: 1px solid var(--tg-border);
  border-radius: 8px;
  padding: 10px;
  margin: 0 10px 10px 0;
  background: var(--tg-surface);
  display: flex;
  flex-direction: column;
}

.grid-card.grid-card-selected {
  border-color: #06a7ff;
  background: var(--tg-active-bg);
}

.grid-check-wrap {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  background: var(--tg-surface);
  border: 1px solid var(--tg-border-strong);
  cursor: pointer;
}

.grid-card:hover {
  border-color: #06a7ff;
}

.grid-icon-box {
  height: 76px;
  border-radius: 6px;
  background: #f3f4f6;
  color: #4b5563;
  font-weight: 700;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
  cursor: pointer;
}

.dir-box {
  background: #fef3c7;
  color: #b45309;
}

.grid-icon-box.type-image {
  background: #dcfce7;
  color: #15803d;
}

.grid-icon-box.type-video {
  background: #ede9fe;
  color: #6d28d9;
}

.grid-icon-box.type-document {
  background: #dbeafe;
  color: #1d4ed8;
}

.grid-icon-box.fmt-excel {
  background: #f0fdf4;
}

.grid-icon-box.fmt-word {
  background: #eff6ff;
}

.grid-icon-box.fmt-pdf {
  background: #fef2f2;
}

.grid-icon-box.fmt-markdown {
  background: #f5f3ff;
}

.grid-icon-box.fmt-text {
  background: #f0fdfa;
}

.grid-icon-box.fmt-ppt {
  background: #fff7ed;
}

.grid-icon-box.fmt-archive {
  background: #fffbeb;
}

.grid-title {
  font-weight: 600;
  color: var(--tg-text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
  cursor: pointer;
}

.grid-sub {
  font-size: 11px;
  color: var(--tg-text-muted);
  margin-bottom: 10px;
}

.grid-actions {
  margin-top: auto;
}

@media (max-width: 600px) {
  .sidebar { width: 46px; padding: 5px; }
  .sidebar .nav-label, .sidebar .nav-count, .sidebar .pool-card { display: none; }
  .sidebar .nav-item { justify-content: center; padding: 5px; }
  .grid-card { max-width: 100%; }
}
.hidden-input {
  display: none;
}
</style>

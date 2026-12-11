<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  formatBytes,
  type CloudFolderRecord,
  type FileCategory,
  type SniffedResource,
  type TgConfig
} from '../shared/types';
import type { RuntimeResponse, SniffResourcesResult } from '../shared/messages';
import { DEFAULT_CONFIG, getConfig } from '../storage/config';
import { listAllFolders } from '../storage/db';
import FileIcon from '../shared/FileIcon.vue';
import LoadingSpinner from '../shared/LoadingSpinner.vue';

type FilterTab = 'all' | 'image' | 'video' | 'document';

interface ItemState {
  status: 'idle' | 'uploading' | 'done' | 'error';
  progress?: number;
  error?: string;
}

const config = ref<TgConfig>({ ...DEFAULT_CONFIG });
const folders = ref<CloudFolderRecord[]>([]);
const targetFolderId = ref(0);
const activeTab = ref<FilterTab>('all');

const resources = ref<SniffedResource[]>([]);
const selectedUrls = ref<string[]>([]);
const itemStates = ref<Record<string, ItemState>>({});
const failedThumbs = ref<Record<string, boolean>>({});

const sniffing = ref(false);
const batchRunning = ref(false);
const warningMsg = ref<string | null>(null);
const currentTabId = ref<number | null>(null);

const isConfigured = computed(() => Boolean(config.value.botToken && config.value.chatId));

const counts = computed(() => ({
  all: resources.value.length,
  image: resources.value.filter((r) => r.category === 'image').length,
  video: resources.value.filter((r) => r.category === 'video').length,
  document: resources.value.filter((r) => r.category === 'document').length
}));

const filteredResources = computed(() => {
  if (activeTab.value === 'all') return resources.value;
  return resources.value.filter((r) => r.category === activeTab.value);
});

const allChecked = computed(
  () =>
    filteredResources.value.length > 0 &&
    filteredResources.value.every((r) => selectedUrls.value.includes(r.url))
);

function getDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return '';
  }
}

function toggleSelectAll() {
  if (allChecked.value) {
    selectedUrls.value = [];
  } else {
    selectedUrls.value = filteredResources.value.map((r) => r.url);
  }
}

function toggleItem(url: string) {
  if (selectedUrls.value.includes(url)) {
    selectedUrls.value = selectedUrls.value.filter((u) => u !== url);
  } else {
    selectedUrls.value = [...selectedUrls.value, url];
  }
}

function openDrivePage(onboarding = false) {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    const target = onboarding ? 'options.html?onboarding=1' : 'options.html';
    void chrome.tabs.create({ url: chrome.runtime.getURL(target) });
  } else if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open(onboarding ? 'options.html?onboarding=1' : 'options.html', '_blank');
  }
}

function openTelegramLogin() {
  const url = 'https://web.telegram.org/k/';
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    void chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

async function sniffCurrentTab() {
  sniffing.value = true;
  warningMsg.value = null;

  try {
    // Allow standalone preview or automated UI inspection via injected mock list
    const mockList = (window as unknown as { __TG_PREVIEW_RESOURCES__?: SniffedResource[] })
      .__TG_PREVIEW_RESOURCES__;
    if (Array.isArray(mockList)) {
      resources.value = mockList;
      return;
    }

    if (typeof chrome === 'undefined' || !chrome.tabs?.query || !chrome.runtime?.sendMessage) {
      warningMsg.value = '当前为独立页面预览，请在 Chrome 扩展弹窗中使用网页资源嗅探';
      return;
    }

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab?.id) {
      warningMsg.value = '未检测到活动标签页';
      return;
    }
    currentTabId.value = tab.id;

    const response = (await chrome.runtime.sendMessage({
      type: 'GET_TAB_SNIFFED_RESOURCES',
      tabId: tab.id
    })) as RuntimeResponse<SniffResourcesResult>;

    if (!response?.ok) {
      warningMsg.value = response?.error || '页面资源嗅探失败';
      return;
    }

    resources.value = response.data.resources;
    if (response.data.domWarning) {
      warningMsg.value = response.data.domWarning;
    }
  } catch (err) {
    warningMsg.value = err instanceof Error ? err.message : '嗅探异常';
  } finally {
    sniffing.value = false;
  }
}

async function uploadSingle(item: SniffedResource) {
  if (!isConfigured.value) {
    openDrivePage(true);
    return;
  }

  itemStates.value = {
    ...itemStates.value,
    [item.url]: { status: 'uploading', progress: 15 }
  };

  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      throw new Error('需要在扩展环境中执行后台上传');
    }
    const res = (await chrome.runtime.sendMessage({
      type: 'UPLOAD_URL_TO_TG',
      payload: {
        url: item.url,
        filename: item.filename,
        mimeType: item.mimeType,
        folderId: targetFolderId.value,
        pageTitle: item.pageTitle
      }
    })) as RuntimeResponse<unknown>;

    if (!res?.ok) {
      throw new Error(res?.error || '上传失败');
    }

    itemStates.value = {
      ...itemStates.value,
      [item.url]: { status: 'done', progress: 100 }
    };
  } catch (err) {
    itemStates.value = {
      ...itemStates.value,
      [item.url]: {
        status: 'error',
        error: err instanceof Error ? err.message : '上传失败'
      }
    };
  }
}

async function uploadBatchSelected() {
  if (!isConfigured.value) {
    openDrivePage(true);
    return;
  }
  const picked = filteredResources.value.filter((r) => selectedUrls.value.includes(r.url));
  if (picked.length === 0) return;

  batchRunning.value = true;
  for (const r of picked) {
    itemStates.value[r.url] = { status: 'uploading', progress: 10 };
  }

  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      throw new Error('需要在扩展环境中执行后台批量上传');
    }
    const res = (await chrome.runtime.sendMessage({
      type: 'BATCH_UPLOAD_URLS_TO_TG',
      payload: {
        folderId: targetFolderId.value,
        items: picked.map((r) => ({
          url: r.url,
          filename: r.filename,
          mimeType: r.mimeType,
          pageTitle: r.pageTitle
        }))
      }
    })) as RuntimeResponse<Array<{ url: string; ok: boolean; error?: string }>>;

    if (!res?.ok) {
      throw new Error(res?.error || '批量上传失败');
    }

    for (const row of res.data) {
      itemStates.value[row.url] = row.ok
        ? { status: 'done', progress: 100 }
        : { status: 'error', error: row.error || '失败' };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '批量上传失败';
    for (const r of picked) {
      itemStates.value[r.url] = { status: 'error', error: msg };
    }
  } finally {
    batchRunning.value = false;
  }
}

function categoryBadgeText(cat: FileCategory): string {
  if (cat === 'image') return '图';
  if (cat === 'video') return '视频';
  if (cat === 'document') return '文档';
  if (cat === 'audio') return '音';
  return '文件';
}

onMounted(async () => {
  const [cfg, folderList] = await Promise.all([getConfig(), listAllFolders()]);
  config.value = cfg;
  folders.value = folderList;
  targetFolderId.value = cfg.defaultFolderId || 0;
  await sniffCurrentTab();
});
</script>

<template>
  <div class="popup-shell">
    <!-- Top Bar -->
    <header class="popup-header">
      <div class="h-row">
        <span class="popup-title">TG 云盘嗅探</span>
        <span class="conn-dot" :class="isConfigured ? 'dot-ok' : 'dot-warn'">
          {{ isConfigured ? '已绑定' : '未配置' }}
        </span>
      </div>

      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          :disabled="sniffing"
          @click="sniffCurrentTab"
        >
          {{ sniffing ? '嗅探中...' : '重新嗅探' }}
        </button>
        <button type="button" class="ctl-btn ctl-btn-primary" @click="openDrivePage(false)">
          打开网盘
        </button>
      </div>
    </header>

    <!-- Config Reminder -->
    <div v-if="!isConfigured" class="cfg-banner">
      <div class="cfg-banner-text">
        尚未配置 Telegram Bot，请先登录 Telegram 并完成 3 分钟初始化向导。
      </div>
      <div class="h-row">
        <button type="button" class="ctl-btn" @click="openTelegramLogin">登录 Telegram</button>
        <button type="button" class="ctl-btn ctl-btn-primary" @click="openDrivePage(true)">
          打开引导配置
        </button>
      </div>
    </div>

    <!-- Filter & Target Folder -->
    <div class="filter-bar">
      <div class="h-row">
        <button
          v-for="tab in (['all', 'image', 'video', 'document'] as FilterTab[])"
          :key="tab"
          type="button"
          class="ctl-btn tab-btn"
          :class="{ 'ctl-btn-active': activeTab === tab }"
          @click="activeTab = tab"
        >
          {{
            tab === 'all'
              ? `全部 ${counts.all}`
              : tab === 'image'
                ? `图片 ${counts.image}`
                : tab === 'video'
                  ? `视频 ${counts.video}`
                  : `文档 ${counts.document}`
          }}
        </button>
      </div>
    </div>

    <div class="folder-bar">
      <label class="ctl-label folder-label" for="popup-target-folder">存入目录</label>
      <select
        id="popup-target-folder"
        v-model.number="targetFolderId"
        class="ctl-select folder-select"
      >
        <option :value="0">全部文件（根目录）</option>
        <option v-for="folder in folders" :key="folder.id" :value="folder.id">
          {{ folder.name }}
        </option>
      </select>
    </div>

    <div v-if="warningMsg" class="warn-box">{{ warningMsg }}</div>

    <!-- Resource List -->
    <div class="res-list">
      <div v-if="sniffing && filteredResources.length === 0" class="empty-msg">
        <LoadingSpinner :size="28" label="正在扫描当前网页图片、视频与文档链接..." />
      </div>
      <div v-else-if="filteredResources.length === 0" class="empty-msg">
        未嗅探到可上传的图片、视频或文档资源。
      </div>

      <div v-for="item in filteredResources" :key="item.url" class="res-row">
        <input
          type="checkbox"
          class="row-check"
          :checked="selectedUrls.includes(item.url)"
          @change="toggleItem(item.url)"
        />
        <img
          v-if="item.category === 'image' && !failedThumbs[item.url]"
          :src="item.url"
          alt=""
          class="thumb-img"
          @error="failedThumbs[item.url] = true"
        />
        <div v-else class="thumb-badge">
          <FileIcon :kind="item.category" :size="22" />
        </div>

        <div class="res-info">
          <div class="res-name" :title="item.filename">{{ item.filename }}</div>
          <div class="res-meta">
            <span>{{ getDomain(item.url) }}</span>
            <span v-if="item.width && item.height"> · {{ item.width }}×{{ item.height }}</span>
            <span v-if="item.size"> · {{ formatBytes(item.size) }}</span>
          </div>
          <div v-if="itemStates[item.url]?.error" class="res-err">
            {{ itemStates[item.url]?.error }}
          </div>
        </div>

        <button
          type="button"
          class="ctl-btn"
          :class="{
            'ctl-btn-primary': itemStates[item.url]?.status !== 'done',
            'ctl-btn-active': itemStates[item.url]?.status === 'done'
          }"
          :disabled="itemStates[item.url]?.status === 'uploading'"
          @click="uploadSingle(item)"
        >
          {{
            itemStates[item.url]?.status === 'uploading'
              ? '上传中'
              : itemStates[item.url]?.status === 'done'
                ? '已上传'
                : itemStates[item.url]?.status === 'error'
                  ? '重试'
                  : '上传'
          }}
        </button>
      </div>
    </div>

    <!-- Bottom Bar -->
    <footer class="popup-footer">
      <label class="h-row check-all-label">
        <input type="checkbox" :checked="allChecked" @change="toggleSelectAll" />
        <span>全选当前</span>
      </label>

      <button
        type="button"
        class="ctl-btn ctl-btn-primary"
        :disabled="batchRunning || selectedUrls.length === 0"
        @click="uploadBatchSelected"
      >
        {{ batchRunning ? '批量上传中...' : `批量上传 (${selectedUrls.length})` }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.popup-shell {
  width: 440px;
  height: 580px;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  overflow: hidden;
}

.popup-header {
  padding: 10px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.popup-title {
  font-size: 14px;
  font-weight: 700;
  color: #111827;
}

.conn-dot {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}

.dot-ok {
  background: #ecfdf5;
  color: #047857;
}

.dot-warn {
  background: #fffbeb;
  color: #b45309;
}

.cfg-banner {
  margin: 10px 10px 0 10px;
  padding: 10px;
  border-radius: 6px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  display: flex;
  flex-direction: column;
}

.cfg-banner-text {
  margin-bottom: 10px;
  line-height: 1.4;
}

.filter-bar {
  padding: 10px 10px 0 10px;
  flex-shrink: 0;
}

.tab-btn {
  padding: 0 10px;
}

.folder-bar {
  padding: 10px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.folder-label {
  margin-right: 10px;
}

.folder-select {
  flex: 1;
  min-width: 0;
}

.warn-box {
  margin: 10px 10px 0 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  color: #0369a1;
  font-size: 11px;
  flex-shrink: 0;
}

.res-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px;
}

.empty-msg {
  padding: 36px 10px;
  text-align: center;
  color: #6b7280;
}

.res-row {
  display: flex;
  align-items: center;
  padding: 8px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  margin-bottom: 10px;
  background: #ffffff;
}

.res-row:last-child {
  margin-bottom: 0;
}

.row-check {
  margin: 0 10px 0 0;
  flex-shrink: 0;
}

.thumb-img,
.thumb-badge {
  width: 38px;
  height: 38px;
  border-radius: 6px;
  margin-right: 10px;
  flex-shrink: 0;
}

.thumb-img {
  object-fit: cover;
  border: 1px solid #e5e7eb;
}

.thumb-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border: 1px solid #e5e7eb;
}

.res-info {
  flex: 1;
  min-width: 0;
  margin-right: 10px;
}

.res-name {
  font-weight: 600;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.res-meta {
  font-size: 11px;
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.res-err {
  font-size: 11px;
  color: #e11d48;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.popup-footer {
  padding: 10px;
  border-top: 1px solid #e5e7eb;
  background: #f9fafb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.check-all-label {
  cursor: pointer;
}
</style>

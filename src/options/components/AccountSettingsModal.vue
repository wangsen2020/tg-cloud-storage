<script setup lang="ts">
import { uiMessages } from '../../shared/i18n/messages/ui';
import { settingsText as t } from '../../shared/i18n/settings';
import { computed, reactive, ref, watch } from 'vue';
import { ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus';
import type { StorageProviderId, SummaryStats, TgConfig } from '../../shared/types';
import { APP_VERSION } from '../../shared/version';
import { saveConfig } from '../../storage/config';
import { db, saveCloudAccount } from '../../storage/db';
import { TelegramBotAdapter } from '../../storage/adapters/telegram';
import { clearLogs, getLogs, MAX_LOG_ENTRIES, type AppLogEntry } from '../../storage/logger';
import { formatBytes, formatDateTime } from '../../shared/types';
import ToolbarIconButton from './ToolbarIconButton.vue';

export type SystemSettingsTab =
  | 'local-data'
  | 'backup'
  | 'storage'
  | 'pagination'
  | 'exec-logs'
  | 'error-logs'
  | 'versions'
  | 'upgrades';

const props = defineProps<{
  visible: boolean;
  config: TgConfig;
  stats: SummaryStats;
  pageSize: number;
  viewMode: 'list' | 'grid';
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'updated', next: TgConfig): void;
  (e: 'export-snapshot'): void;
  (e: 'import-snapshot'): void;
  (e: 'update-pagination', payload: { pageSize: number; viewMode: 'list' | 'grid' }): void;
  (e: 'notify', payload: { ok: boolean; text: string }): void;
}>();

const NAV_ITEMS: Array<{ id: SystemSettingsTab; label: string; icon: string }> = [
  { id: 'local-data', label: t.local, icon: 'M4 6c0 1.66 3.58 3 8 3s8-1.34 8-3-3.58-3-8-3-8 1.34-8 3Zm0 6c0 1.66 3.58 3 8 3s8-1.34 8-3M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6' },
  { id: 'backup', label: t.backup, icon: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Zm-7-9v6m-3-3h6' },
  { id: 'storage', label: t.storage, icon: 'M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3h1V6a4 4 0 0 1 4-4Zm-2 10h.01M14 12h.01' },
  { id: 'pagination', label: t.pagination, icon: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' },
  { id: 'exec-logs', label: t.activity, icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm-1 1v5h5M8 13h8M8 17h5' },
  { id: 'error-logs', label: t.errors, icon: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0ZM12 9v4m0 4h.01' },
  { id: 'versions', label: t.history, icon: 'M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z' },
  { id: 'upgrades', label: t.upgrades, icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm-2 15v-6m-3 3 3-3 3 3' }
];

interface EngineOption {
  id: StorageProviderId;
  name: string;
  desc: string;
  available: boolean;
}

const ENGINES: EngineOption[] = [
  {
    id: 'telegram',
    name: t.telegram,
    desc: t.telegramDesc,
    available: true
  },
  {
    id: 'google-drive',
    name: 'Google Drive',
    desc: t.googleDesc,
    available: false
  },
  {
    id: 'onedrive',
    name: 'Microsoft OneDrive',
    desc: t.oneDriveDesc,
    available: false
  },
  {
    id: 'cloudflare-r2',
    name: 'Cloudflare R2',
    desc: t.r2Desc,
    available: false
  },
  {
    id: 'webdav',
    name: t.webdav,
    desc: t.webdavDesc,
    available: false
  }
];

const VERSION_HISTORY = [
  { ver: 'v0.11.0', date: '2026-12-14', items: [uiMessages.page.languages] },
  { ver: 'v0.10.0', date: '2026-12-14', items: [t.englishUi] },
  { ver: 'v0.9.0', date: '2026-12-11', items: [t.darkMode, t.batchActions, t.settingsLayout] },
  { ver: 'v0.8.2', date: '2026-12-11', items: [t.inlineRename, t.tooltips, t.selection] },
  { ver: 'v0.8.1', date: '2026-12-11', items: [t.notifications, t.navigation, t.selectAll] },
  { ver: 'v0.8.0', date: '2026-12-11', items: [t.providers, t.move] },
  { ver: 'v0.7.0', date: '2026-12-10', items: [t.documents, t.images] }
];

const UPGRADE_LOGS = [
  { schema: 'Dexie v3', detail: t.schema3 },
  { schema: 'Dexie v2', detail: t.schema2 },
  { schema: 'Dexie v1', detail: t.schema1 }
];

const activeTab = ref<SystemSettingsTab>('storage');
const selectedEngine = ref<StorageProviderId>('telegram');
const saving = ref(false);
const testing = ref(false);
const testResult = ref<{ ok: boolean; text: string } | null>(null);
const execLogs = ref<AppLogEntry[]>([]);
const errorLogs = ref<AppLogEntry[]>([]);
const clearingCache = ref(false);

const localPageSize = ref(props.pageSize);
const localViewMode = ref<'list' | 'grid'>(props.viewMode);

const tgForm = reactive({
  accountName: '',
  botToken: '',
  chatId: '',
  chunkSizeMB: 18
});

async function loadLogsForTab(tab: SystemSettingsTab) {
  if (tab === 'exec-logs') {
    execLogs.value = await getLogs('exec');
  } else if (tab === 'error-logs') {
    errorLogs.value = await getLogs('error');
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      tgForm.accountName = props.config.accountName || '';
      tgForm.botToken = props.config.botToken || '';
      tgForm.chatId = props.config.chatId || '';
      tgForm.chunkSizeMB = props.config.chunkSizeMB || 18;
      localPageSize.value = props.pageSize;
      localViewMode.value = props.viewMode;
      testResult.value = null;
      void loadLogsForTab(activeTab.value);
    }
  }
);

watch(activeTab, (tab) => {
  void loadLogsForTab(tab);
});

const tgConnected = computed(() => Boolean(props.config.botToken && props.config.chatId));
const activeEngine = computed(() => ENGINES.find((e) => e.id === selectedEngine.value) ?? ENGINES[0]);

const headerHint = computed(() => {
  switch (activeTab.value) {
    case 'storage':
      return t.storageHelp;
    case 'local-data':
      return t.localHelp;
    case 'backup':
      return t.backupHelp;
    case 'pagination':
      return t.paginationHelp;
    case 'exec-logs':
      return t.activityHelp(MAX_LOG_ENTRIES);
    case 'error-logs':
      return t.errorsHelp(MAX_LOG_ENTRIES);
    case 'versions':
      return t.historyHelp(APP_VERSION);
    case 'upgrades':
      return t.upgradeHelp;
  }
});

function openGuidePage() {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('guide.html') });
  } else {
    window.open('guide.html', '_blank', 'noopener');
  }
}

async function handleTestTg() {
  testResult.value = null;
  if (!tgForm.botToken.trim() || !tgForm.chatId.trim()) {
    testResult.value = { ok: false, text: t.missingFields };
    return;
  }
  testing.value = true;
  try {
    const adapter = new TelegramBotAdapter({
      ...props.config,
      botToken: tgForm.botToken.trim(),
      chatId: tgForm.chatId.trim()
    });
    const res = await adapter.testConnection();
    testResult.value = { ok: true, text: t.connected(res.botUsername, res.chatTitle) };
    if (!tgForm.accountName.trim() && res.chatTitle) {
      tgForm.accountName = res.chatTitle;
    }
  } catch (err) {
    testResult.value = { ok: false, text: err instanceof Error ? err.message : t.connectionFailed };
  } finally {
    testing.value = false;
  }
}

async function handleSaveTg() {
  saving.value = true;
  testResult.value = null;
  try {
    const cleanName = tgForm.accountName.trim();
    const cleanToken = tgForm.botToken.trim();
    const cleanChatId = tgForm.chatId.trim();
    const nextCfg = await saveConfig({
      accountName: cleanName,
      botToken: cleanToken,
      chatId: cleanChatId,
      chunkSizeMB: Number(tgForm.chunkSizeMB) || 18
    });
    const now = Date.now();
    await saveCloudAccount({
      id: 'telegram:default',
      provider: 'telegram',
      displayName: cleanName || (cleanChatId ? `TG (${cleanChatId})` : t.telegram),
      enabled: Boolean(cleanToken && cleanChatId),
      status: cleanToken && cleanChatId ? 'connected' : 'unconfigured',
      credentials: { chatId: cleanChatId },
      quotaText: t.unlimited,
      createdAt: now,
      updatedAt: now
    });
    emit('updated', nextCfg);
    testResult.value = { ok: true, text: t.saved };
  } finally {
    saving.value = false;
  }
}

async function handleClearPreviewCache() {
  clearingCache.value = true;
  try {
    await db.mediaCache.clear();
    emit('notify', { ok: true, text: t.cacheCleared });
  } finally {
    clearingCache.value = false;
  }
}

function handlePaginationChange() {
  emit('update-pagination', {
    pageSize: Number(localPageSize.value) || 20,
    viewMode: localViewMode.value
  });
}

async function handleClearLogs(kind: 'exec' | 'error') {
  await clearLogs(kind);
  await loadLogsForTab(kind === 'exec' ? 'exec-logs' : 'error-logs');
  emit('notify', { ok: true, text: kind === 'exec' ? t.activityCleared : t.errorsCleared });
}
</script>

<template>
  <div v-if="visible" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card sys-modal">
      <!-- Left System Navigation -->
      <aside class="sys-sidebar">
        <div class="sys-sidebar-title">{{ t.title }}</div>
        <nav class="sys-nav" :aria-label="t.navigationLabel">
          <button
            v-for="item in NAV_ITEMS"
            :key="item.id"
            type="button"
            class="sys-nav-item"
            :class="{ 'sys-nav-active': activeTab === item.id }"
            @click="activeTab = item.id"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path :d="item.icon" />
            </svg>
            <span>{{ item.label }}</span>
          </button>
        </nav>
      </aside>

      <!-- Right Content Area -->
      <div class="sys-main">
        <div class="sys-header">
          <el-select v-model="activeTab" class="compact-nav" :aria-label="t.navigationLabel">
            <el-option v-for="item in NAV_ITEMS" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
          <div class="sys-hint">
            <span>{{ headerHint }}</span>
            <button
              v-if="activeTab === 'storage'"
              type="button"
              class="sys-link-btn"
              @click="openGuidePage"
            >
              {{ t.guide }}
            </button>
          </div>
          <ToolbarIconButton icon="close" :label="t.close" @click="emit('close')" />
        </div>

        <div class="sys-body">
          <!-- Tab 1: 存储配置 (aligned with XFollower AI 引擎) -->
          <div v-if="activeTab === 'storage'" class="engine-layout">
            <el-select v-model="selectedEngine" class="compact-provider" :aria-label="t.providersLabel">
              <el-option v-for="engine in ENGINES" :key="engine.id" :label="engine.name" :value="engine.id" />
            </el-select>
            <div class="engine-list" role="tablist" :aria-label="t.providersLabel">
              <button
                v-for="engine in ENGINES"
                :key="engine.id"
                type="button"
                role="tab"
                :aria-selected="selectedEngine === engine.id"
                class="engine-item"
                :class="{ 'engine-active': selectedEngine === engine.id }"
                @click="selectedEngine = engine.id"
              >
                <span class="engine-name">{{ engine.name }}</span>
                <span
                  class="engine-dot"
                  :class="engine.id === 'telegram' && tgConnected ? 'dot-on' : 'dot-off'"
                />
              </button>
            </div>

            <div class="engine-detail">
              <div class="detail-head">
                <div>
                  <div class="detail-title">{{ activeEngine.name }}</div>
                  <div class="detail-desc">{{ activeEngine.desc }}</div>
                </div>
                <div class="detail-use-row">
                  <span class="detail-use-label">{{ t.enable }}</span>
                  <el-switch
                    :aria-label="activeEngine.name"
                    :model-value="activeEngine.id === 'telegram' ? tgConnected : false"
                    disabled
                    size="small"
                  />
                </div>
              </div>

              <template v-if="activeEngine.id === 'telegram'">
                <div class="detail-info-box">
                  {{ t.telegramHelp }}
                </div>

                <div class="form-row">
                  <label class="ctl-label form-label" for="sys-tg-account">{{ t.accountName }}</label>
                  <el-input
                    id="sys-tg-account"
                    v-model="tgForm.accountName"
                    clearable
                    :placeholder="t.accountPlaceholder"
                  />
                </div>

                <div class="form-row">
                  <label class="ctl-label form-label" for="sys-tg-token">{{ uiMessages.page.token }}</label>
                  <el-input
                    id="sys-tg-token"
                    v-model="tgForm.botToken"
                    type="password"
                    show-password
                    clearable
                    placeholder="123456789:ABCdef..."
                  />
                </div>

                <div class="form-row">
                  <label class="ctl-label form-label" for="sys-tg-chat">{{ t.chatId }}</label>
                  <el-input
                    id="sys-tg-chat"
                    v-model="tgForm.chatId"
                    clearable
                    placeholder="-100xxxxxxxxxx"
                  />
                </div>

                <div class="form-row">
                  <label class="ctl-label form-label" for="sys-tg-chunk">{{ t.chunkSize }}</label>
                  <el-input-number
                    id="sys-tg-chunk"
                    v-model="tgForm.chunkSizeMB"
                    :min="5"
                    :max="19"
                    controls-position="right"
                    style="width: 100%"
                  />
                </div>

                <div v-if="testResult" class="test-banner" :class="testResult.ok ? 'test-ok' : 'test-err'">
                  {{ testResult.text }}
                </div>

                <div class="h-row detail-actions">
                  <button type="button" class="ctl-btn" :disabled="testing" @click="handleTestTg">
                    {{ testing ? t.testing : t.test }}
                  </button>
                  <button type="button" class="ctl-btn ctl-btn-primary" :disabled="saving" @click="handleSaveTg">
                    {{ saving ? t.saving : t.save }}
                  </button>
                </div>
              </template>

              <template v-else>
                <div class="detail-info-box">
                  {{ t.planned(activeEngine.name, activeEngine.id) }}
                </div>
              </template>
            </div>
          </div>

          <!-- Tab 2: 本地数据 -->
          <div v-else-if="activeTab === 'local-data'" class="tab-panel">
            <div class="stat-grid">
              <div class="stat-card">
                <div class="stat-label">{{ t.indexed }}</div>
                <div class="stat-val">{{ t.itemCount(stats.all) }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ t.trashed }}</div>
                <div class="stat-val">{{ t.itemCount(stats.trash) }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">{{ t.totalSize }}</div>
                <div class="stat-val">{{ formatBytes(stats.totalBytes) }}</div>
              </div>
            </div>
            <div class="detail-info-box">
              {{ t.localInfo }}
            </div>
            <div class="h-row">
              <button type="button" class="ctl-btn" :disabled="clearingCache" @click="handleClearPreviewCache">
                {{ clearingCache ? t.clearing : t.clearCache }}
              </button>
            </div>
          </div>

          <!-- Tab 3: 备份设置 -->
          <div v-else-if="activeTab === 'backup'" class="tab-panel">
            <div class="detail-info-box">
              {{ t.backupInfo }}
            </div>
            <div class="h-row">
              <button type="button" class="ctl-btn ctl-btn-primary" @click="emit('export-snapshot')">
                {{ t.exportIndex }}
              </button>
              <button type="button" class="ctl-btn" @click="emit('import-snapshot')">
                {{ t.importIndex }}
              </button>
            </div>
          </div>

          <!-- Tab 4: 列表分页 -->
          <div v-else-if="activeTab === 'pagination'" class="tab-panel">
            <div class="form-row">
              <label class="ctl-label form-label" for="sys-page-size">{{ t.pageSize }}</label>
              <el-select
                id="sys-page-size"
                v-model="localPageSize"
                style="width: 100%"
                @change="handlePaginationChange"
              >
                <el-option :value="10" :label="t.ten" />
                <el-option :value="20" :label="t.twenty" />
                <el-option :value="50" :label="t.fifty" />
                <el-option :value="100" :label="t.hundred" />
              </el-select>
            </div>
            <div class="form-row">
              <label class="ctl-label form-label" for="sys-view-mode">{{ t.defaultView }}</label>
              <el-select
                id="sys-view-mode"
                v-model="localViewMode"
                style="width: 100%"
                @change="handlePaginationChange"
              >
                <el-option value="grid" :label="t.grid" />
                <el-option value="list" :label="t.list" />
              </el-select>
            </div>
          </div>

          <!-- Tab 5 & 6: 执行日志 / 异常日志 (max 5000 FIFO) -->
          <div v-else-if="activeTab === 'exec-logs' || activeTab === 'error-logs'" class="tab-panel logs-panel">
            <div class="logs-toolbar">
              <span class="ctl-label">
                {{ t.logCount(activeTab === 'exec-logs' ? execLogs.length : errorLogs.length, MAX_LOG_ENTRIES) }}
              </span>
              <div class="h-row">
                <button type="button" class="ctl-btn" @click="loadLogsForTab(activeTab)">{{ t.refresh }}</button>
                <button
                  type="button"
                  class="ctl-btn ctl-btn-danger"
                  @click="handleClearLogs(activeTab === 'exec-logs' ? 'exec' : 'error')"
                >
                  {{ t.clearLog }}
                </button>
              </div>
            </div>
            <div class="logs-list">
              <div
                v-if="(activeTab === 'exec-logs' ? execLogs : errorLogs).length === 0"
                class="logs-empty"
              >
                {{ activeTab === 'exec-logs' ? t.noActivity : t.noErrors }}
              </div>
              <div
                v-for="entry in (activeTab === 'exec-logs' ? execLogs : errorLogs)"
                :key="entry.id"
                class="log-row"
              >
                <span class="log-time">{{ formatDateTime(entry.ts) }}</span>
                <span class="log-action">{{ entry.action }}</span>
                <span class="log-detail">{{ entry.detail }}</span>
              </div>
            </div>
          </div>

          <!-- Tab 7: 版本历史 -->
          <div v-else-if="activeTab === 'versions'" class="tab-panel">
            <div v-for="v in VERSION_HISTORY" :key="v.ver" class="timeline-card">
              <div class="timeline-head">
                <span class="timeline-ver">{{ v.ver }}</span>
                <span class="timeline-date">{{ v.date }}</span>
              </div>
              <ul class="timeline-list">
                <li v-for="item in v.items" :key="item">{{ item }}</li>
              </ul>
            </div>
          </div>

          <!-- Tab 8: 升级日志 -->
          <div v-else-if="activeTab === 'upgrades'" class="tab-panel">
            <div v-for="u in UPGRADE_LOGS" :key="u.schema" class="timeline-card">
              <div class="timeline-head">
                <span class="timeline-ver">{{ u.schema }}</span>
              </div>
              <div class="timeline-desc">{{ u.detail }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sys-modal {
  width: 820px;
  max-width: 96vw;
  height: 540px;
  max-height: 90vh;
  padding: 0;
  overflow: hidden;
  flex-direction: row;
}

.sys-sidebar {
  width: 175px;
  flex-shrink: 0;
  background: var(--tg-surface-subtle);
  border-right: 1px solid var(--tg-border);
  padding: 14px 10px;
  display: flex;
  flex-direction: column;
}

.sys-sidebar-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--tg-text-strong);
  padding: 4px 10px 12px 10px;
}

.sys-nav {
  display: flex;
  flex-direction: column;
}

.sys-nav-item {
  min-height: 34px;
  padding: 0 10px;
  margin-bottom: 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--tg-text);
  font-family: inherit;
  font-size: 12px;
  display: flex;
  align-items: center;
  cursor: pointer;
  text-align: left;
}

.sys-nav-item svg {
  margin-right: 8px;
  flex-shrink: 0;
  opacity: 0.78;
}

.sys-nav-item:hover {
  background: var(--tg-hover);
}

.sys-nav-active {
  background: var(--tg-active-bg);
  color: var(--tg-active-text);
  font-weight: 600;
}

.sys-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--tg-surface);
}

.sys-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--tg-border);
}

.sys-hint {
  font-size: 12px;
  color: var(--tg-text-muted);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.sys-link-btn {
  border: 0;
  background: transparent;
  color: #0284c7;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0 4px;
}

.sys-body {
  flex: 1;
  min-height: 0;
  padding: 14px;
  overflow-y: auto;
}

.engine-layout {
  display: flex;
  height: 100%;
  min-height: 340px;
}

.engine-list {
  width: 180px;
  flex-shrink: 0;
  border-right: 1px solid var(--tg-border);
  padding-right: 10px;
  display: flex;
  flex-direction: column;
}

.engine-item {
  height: 34px;
  padding: 0 10px;
  margin-bottom: 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--tg-text);
  font-family: inherit;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
}

.engine-item:hover {
  background: var(--tg-hover);
}

.engine-active {
  background: var(--tg-active-bg);
  color: var(--tg-active-text);
  font-weight: 600;
}

.engine-name {
  text-align: left;
  line-height: 1.3;
}

.engine-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
  margin-left: 6px;
}

.dot-on {
  background: #10b981;
}

.dot-off {
  background: #9ca3af;
}

.engine-detail {
  flex: 1;
  min-width: 0;
  padding-left: 16px;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}

.detail-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--tg-text-strong);
  margin-bottom: 4px;
}

.detail-desc {
  font-size: 12px;
  color: var(--tg-text-muted);
  line-height: 1.5;
}

.detail-use-row {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: 12px;
}

.detail-use-label {
  font-size: 12px;
  color: var(--tg-text-muted);
  margin-right: 6px;
}

.use-switch {
  width: 34px;
  height: 18px;
  border-radius: 999px;
  background: #cbd5e1;
  position: relative;
  display: inline-block;
}

.use-switch-on {
  background: #10b981;
}

.use-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: #ffffff;
  transition: transform 0.15s ease;
}

.use-switch-on .use-knob {
  transform: translateX(16px);
}

.detail-info-box {
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--tg-surface-subtle);
  border: 1px solid var(--tg-border);
  color: var(--tg-text);
  font-size: 12px;
  line-height: 1.5;
  margin-bottom: 12px;
}

.form-row {
  margin-bottom: 10px;
}

.form-label {
  display: block;
  height: auto;
  margin-bottom: 4px;
}

.form-input {
  width: 100%;
}

.test-banner {
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 12px;
  margin-bottom: 10px;
}

.test-ok {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}

.test-err {
  background: var(--tg-danger-bg);
  color: var(--tg-danger-text);
  border: 1px solid var(--tg-danger-border);
}

.detail-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
  margin-top: 8px;
}

.tab-panel {
  display: flex;
  flex-direction: column;
}

.stat-grid {
  display: flex;
  margin-bottom: 12px;
}

.stat-card {
  flex: 1;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--tg-surface-subtle);
  border: 1px solid var(--tg-border);
  margin-right: 10px;
}

.stat-card:last-child {
  margin-right: 0;
}

.stat-label {
  font-size: 11px;
  color: var(--tg-text-muted);
  margin-bottom: 4px;
}

.stat-val {
  font-size: 15px;
  font-weight: 700;
  color: var(--tg-text-strong);
}

.logs-panel {
  height: 100%;
}

.logs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.logs-list {
  flex: 1;
  border: 1px solid var(--tg-border);
  border-radius: 6px;
  background: var(--tg-surface-subtle);
  padding: 8px;
  overflow-y: auto;
  min-height: 280px;
}

.logs-empty {
  text-align: center;
  color: var(--tg-text-muted);
  padding: 40px 0;
}

.log-row {
  display: flex;
  align-items: baseline;
  padding: 4px 0;
  border-bottom: 1px solid var(--tg-border-subtle);
  font-size: 11px;
}

.log-time {
  color: var(--tg-text-muted);
  width: 120px;
  flex-shrink: 0;
}

.log-action {
  font-weight: 600;
  color: var(--tg-active-text);
  width: 84px;
  flex-shrink: 0;
}

.log-detail {
  color: var(--tg-text);
  flex: 1;
  word-break: break-all;
}

.timeline-card {
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--tg-surface-subtle);
  border: 1px solid var(--tg-border);
  margin-bottom: 10px;
}

.timeline-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.timeline-ver {
  font-weight: 700;
  color: var(--tg-active-text);
}

.timeline-date {
  font-size: 11px;
  color: var(--tg-text-muted);
}

.timeline-list {
  margin: 0;
  padding-left: 18px;
  color: var(--tg-text);
  line-height: 1.6;
}

.timeline-desc {
  color: var(--tg-text);
  line-height: 1.5;
}
.compact-nav, .compact-provider { display: none; }

@media (max-width: 780px) {
  .engine-list { display: none; }
  .compact-provider { display: block; margin-bottom: 10px; }
  .engine-layout { display: block; height: auto; }
  .engine-detail { padding-left: 0; }
  .tab-panel > .h-row, .detail-actions, .logs-toolbar { flex-wrap: wrap; }
  .tab-panel > .h-row > button, .detail-actions > button { margin-bottom: 10px; }
  .stat-grid { flex-wrap: wrap; }
  .stat-card { margin-bottom: 10px; }
}
@media (max-width: 600px) {
  .sys-sidebar { display: none; }
  .sys-main { min-height: 0; }
  .sys-modal { height: 90vh; }
  .sys-header { flex-wrap: wrap; padding: 10px; }
  .compact-nav { display: block; width: calc(100% - 40px); }
  .sys-hint { order: 1; width: 100%; margin-top: 10px; }
  .sys-body { padding: 10px; }
  .logs-toolbar > .h-row { margin-top: 5px; }
  .log-row { flex-wrap: wrap; }
  .log-detail { flex-basis: 100%; }
}
</style>

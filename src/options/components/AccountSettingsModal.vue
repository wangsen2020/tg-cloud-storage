<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { StorageProviderId, TgConfig } from '../../shared/types';
import { saveConfig } from '../../storage/config';
import { saveCloudAccount } from '../../storage/db';
import { TelegramBotAdapter } from '../../storage/adapters/telegram';
import ToolbarIconButton from './ToolbarIconButton.vue';

const props = defineProps<{
  visible: boolean;
  config: TgConfig;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'updated', next: TgConfig): void;
}>();

interface EngineOption {
  id: StorageProviderId;
  name: string;
  tag: string;
  desc: string;
  available: boolean;
}

const ENGINES: EngineOption[] = [
  {
    id: 'telegram',
    name: 'Telegram 私有频道',
    tag: 'TG',
    desc: '通过 Bot API 将文件分片存储至私有频道，无限容量。',
    available: true
  },
  {
    id: 'google-drive',
    name: 'Google Drive',
    tag: 'GD',
    desc: 'OAuth2 授权挂载个人或团队云端硬盘（即将支持）。',
    available: false
  },
  {
    id: 'onedrive',
    name: 'Microsoft OneDrive',
    tag: 'OD',
    desc: '通过 Microsoft Graph API 挂载 OneDrive 空间（即将支持）。',
    available: false
  },
  {
    id: 'cloudflare-r2',
    name: 'Cloudflare R2',
    tag: 'R2',
    desc: 'S3 兼容对象存储，免流量费高速直连（即将支持）。',
    available: false
  },
  {
    id: 'webdav',
    name: 'WebDAV / Workers 分享',
    tag: 'DAV',
    desc: '挂载私有 WebDAV 网盘或 Cloudflare Workers 公开分享（即将支持）。',
    available: false
  }
];

const selectedEngine = ref<StorageProviderId>('telegram');
const saving = ref(false);
const testing = ref(false);
const testResult = ref<{ ok: boolean; text: string } | null>(null);

const tgForm = reactive({
  accountName: '',
  botToken: '',
  chatId: '',
  chunkSizeMB: 18
});

watch(
  () => props.visible,
  (open) => {
    if (open) {
      selectedEngine.value = 'telegram';
      tgForm.accountName = props.config.accountName || '';
      tgForm.botToken = props.config.botToken || '';
      tgForm.chatId = props.config.chatId || '';
      tgForm.chunkSizeMB = props.config.chunkSizeMB || 18;
      testResult.value = null;
    }
  }
);

const tgConnected = computed(() => Boolean(props.config.botToken && props.config.chatId));
const activeEngine = computed(() => ENGINES.find((e) => e.id === selectedEngine.value) ?? ENGINES[0]);

function engineStatusText(engine: EngineOption): string {
  if (engine.id === 'telegram') {
    return tgConnected.value ? '已绑定' : '未配置';
  }
  return '规划中';
}

function engineStatusClass(engine: EngineOption): string {
  if (engine.id === 'telegram') {
    return tgConnected.value ? 'status-ok' : 'status-warn';
  }
  return 'status-planned';
}

async function handleTestTg() {
  testResult.value = null;
  if (!tgForm.botToken.trim() || !tgForm.chatId.trim()) {
    testResult.value = { ok: false, text: '请先填写 Bot Token 与 Chat ID' };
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
    testResult.value = { ok: true, text: `连接成功：@${res.botUsername} → ${res.chatTitle}` };
    if (!tgForm.accountName.trim() && res.chatTitle) {
      tgForm.accountName = res.chatTitle;
    }
  } catch (err) {
    testResult.value = { ok: false, text: err instanceof Error ? err.message : '连接失败' };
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
      displayName: cleanName || (cleanChatId ? `TG (${cleanChatId})` : 'Telegram 私有频道'),
      enabled: Boolean(cleanToken && cleanChatId),
      status: cleanToken && cleanChatId ? 'connected' : 'unconfigured',
      credentials: { chatId: cleanChatId },
      quotaText: '∞ 无限',
      createdAt: now,
      updatedAt: now
    });
    emit('updated', nextCfg);
    testResult.value = { ok: true, text: '账号与存储绑定已保存' };
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div v-if="visible" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card account-modal">
      <div class="modal-header">
        <h3 class="modal-title">账号与云存储引擎绑定</h3>
        <ToolbarIconButton icon="close" label="关闭" @click="emit('close')" />
      </div>

      <div class="engine-layout">
        <!-- Left: Cloud Provider / Engine List -->
        <div class="engine-list" role="tablist" aria-label="云存储引擎列表">
          <button
            v-for="engine in ENGINES"
            :key="engine.id"
            type="button"
            role="tab"
            :aria-selected="selectedEngine === engine.id"
            class="engine-item"
            :class="{ 'engine-item-active': selectedEngine === engine.id }"
            @click="selectedEngine = engine.id"
          >
            <div class="h-row engine-item-left">
              <span class="engine-tag" :class="`tag-${engine.id}`">{{ engine.tag }}</span>
              <span class="engine-name">{{ engine.name }}</span>
            </div>
            <span class="engine-status" :class="engineStatusClass(engine)">
              {{ engineStatusText(engine) }}
            </span>
          </button>
        </div>

        <!-- Right: Selected Engine Binding Form -->
        <div class="engine-detail">
          <div class="detail-head">
            <div class="detail-title">{{ activeEngine.name }}</div>
            <div class="detail-desc">{{ activeEngine.desc }}</div>
          </div>

          <template v-if="selectedEngine === 'telegram'">
            <div class="form-row">
              <label class="ctl-label form-label">账号 / 频道名</label>
              <input
                v-model="tgForm.accountName"
                type="text"
                class="ctl-input form-input"
                placeholder="例如：我的 Telegram 私有云盘"
              />
            </div>

            <div class="form-row">
              <label class="ctl-label form-label">Bot Token</label>
              <input
                v-model="tgForm.botToken"
                type="password"
                class="ctl-input form-input"
                placeholder="123456:ABC-DEF..."
              />
            </div>

            <div class="form-row">
              <label class="ctl-label form-label">Chat ID</label>
              <input
                v-model="tgForm.chatId"
                type="text"
                class="ctl-input form-input"
                placeholder="-100xxxxxxxxxx"
              />
            </div>

            <div class="form-row">
              <label class="ctl-label form-label">单分片上限</label>
              <select v-model.number="tgForm.chunkSizeMB" class="ctl-select form-input">
                <option :value="10">10 MB（更稳妥）</option>
                <option :value="15">15 MB（均衡）</option>
                <option :value="18">18 MB（推荐）</option>
              </select>
            </div>

            <div v-if="testResult" class="test-banner" :class="testResult.ok ? 'test-ok' : 'test-err'">
              {{ testResult.text }}
            </div>

            <div class="detail-actions h-row">
              <button type="button" class="ctl-btn" :disabled="testing" @click="handleTestTg">
                {{ testing ? '测试中...' : '测试连接' }}
              </button>
              <button type="button" class="ctl-btn ctl-btn-primary" :disabled="saving" @click="handleSaveTg">
                {{ saving ? '保存中...' : '保存绑定' }}
              </button>
            </div>
          </template>

          <template v-else>
            <div class="planned-card">
              <div class="planned-title">多云引擎接口已预留（IndexedDB v5 Schema）</div>
              <div class="planned-desc">
                已在本地数据库预留 <code>accounts</code> 账号绑定表与多云 <code>provider</code> 索引字段，后续版本升级即可直接启用 {{ activeEngine.name }} 挂载与跨云迁移。
              </div>

              <div class="form-row">
                <label class="ctl-label form-label">
                  {{ selectedEngine === 'cloudflare-r2' ? 'Bucket / Endpoint' : selectedEngine === 'webdav' ? 'WebDAV 地址' : 'Client ID' }}
                </label>
                <input
                  type="text"
                  class="ctl-input form-input"
                  disabled
                  :placeholder="`${activeEngine.name} 即将支持`"
                />
              </div>

              <div class="form-row">
                <label class="ctl-label form-label">
                  {{ selectedEngine === 'cloudflare-r2' ? 'Access Key' : selectedEngine === 'webdav' ? '访问凭据' : '授权状态' }}
                </label>
                <input
                  type="text"
                  class="ctl-input form-input"
                  disabled
                  placeholder="敬请期待后续版本"
                />
              </div>

              <div class="detail-actions h-row">
                <button type="button" class="ctl-btn" disabled>即将支持</button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-modal {
  width: 680px;
  max-width: 94vw;
}

.engine-layout {
  display: flex;
  align-items: stretch;
  min-height: 300px;
}

.engine-list {
  width: 220px;
  flex-shrink: 0;
  border-right: 1px solid #e5e7eb;
  padding-right: 10px;
  margin-right: 10px;
  display: flex;
  flex-direction: column;
}

.engine-item {
  width: 100%;
  height: 38px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  margin-bottom: 8px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #ffffff;
  color: #1f2937;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.engine-item:last-child {
  margin-bottom: 0;
}

.engine-item:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.engine-item.engine-item-active {
  background: #e0f2fe;
  border-color: #06a7ff;
  color: #0284c7;
  font-weight: 600;
}

.engine-item-left {
  min-width: 0;
  flex: 1;
  margin-right: 6px;
}

.engine-tag {
  width: 24px;
  height: 20px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: #eff6ff;
  color: #1d4ed8;
}

.tag-telegram {
  background: #e0f2fe;
  color: #0284c7;
}

.tag-google-drive {
  background: #ecfdf5;
  color: #047857;
}

.tag-onedrive {
  background: #eff6ff;
  color: #1d4ed8;
}

.tag-cloudflare-r2 {
  background: #fff7ed;
  color: #c2410c;
}

.tag-webdav {
  background: #f5f3ff;
  color: #6d28d9;
}

.engine-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.engine-status {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  flex-shrink: 0;
}

.status-ok {
  background: #ecfdf5;
  color: #047857;
}

.status-warn {
  background: #fffbeb;
  color: #b45309;
}

.status-planned {
  background: #f3f4f6;
  color: #6b7280;
}

.engine-detail {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.detail-head {
  padding-bottom: 10px;
  border-bottom: 1px solid #f3f4f6;
  margin-bottom: 10px;
}

.detail-title {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  margin-bottom: 4px;
}

.detail-desc {
  font-size: 12px;
  color: #6b7280;
}

.form-row {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.form-label {
  width: 90px;
  flex-shrink: 0;
  margin-right: 10px;
}

.form-input {
  flex: 1;
  min-width: 0;
}

.test-banner {
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
  margin-bottom: 10px;
}

.test-ok {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.test-err {
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #9f1239;
}

.detail-actions {
  margin-top: auto;
  justify-content: flex-end;
  padding-top: 10px;
}

.planned-card {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.planned-title {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 6px;
}

.planned-desc {
  font-size: 12px;
  color: #6b7280;
  background: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 10px;
  line-height: 1.5;
}

@media (max-width: 600px) {
  .engine-layout {
    flex-direction: column;
  }
  .engine-list {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid #e5e7eb;
    padding-right: 0;
    padding-bottom: 10px;
    margin-right: 0;
    margin-bottom: 10px;
  }
}
</style>

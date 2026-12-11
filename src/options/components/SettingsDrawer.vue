<script setup lang="ts">
import { ref, watch } from 'vue';
import { ElInput, ElInputNumber, ElOption, ElSelect } from 'element-plus';
import type { CloudFolderRecord, TgConfig } from '../../shared/types';
import { TelegramBotAdapter } from '../../storage/adapters/telegram';
import { saveConfig } from '../../storage/config';
import GuideScreenshotTip from './GuideScreenshotTip.vue';
import ToolbarIconButton from './ToolbarIconButton.vue';

const props = defineProps<{
  visible: boolean;
  config: TgConfig;
  folders: CloudFolderRecord[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'updated', config: TgConfig): void;
}>();

const botToken = ref(props.config.botToken);
const chatId = ref(props.config.chatId);
const chunkSizeMB = ref(props.config.chunkSizeMB);
const defaultFolderId = ref(props.config.defaultFolderId);

const testing = ref(false);
const testStatus = ref<{ ok: boolean; text: string } | null>(null);

watch(
  () => props.config,
  (next) => {
    botToken.value = next.botToken;
    chatId.value = next.chatId;
    chunkSizeMB.value = next.chunkSizeMB;
    defaultFolderId.value = next.defaultFolderId;
  },
  { deep: true }
);

async function persistNow() {
  const saved = await saveConfig({
    botToken: botToken.value,
    chatId: chatId.value,
    chunkSizeMB: Number(chunkSizeMB.value),
    defaultFolderId: Number(defaultFolderId.value)
  });
  emit('updated', saved);
  return saved;
}

async function handleTestConnection() {
  testing.value = true;
  testStatus.value = null;
  try {
    const saved = await persistNow();
    const adapter = new TelegramBotAdapter(saved);
    const info = await adapter.testConnection();
    testStatus.value = {
      ok: true,
      text: `连接成功：机器人 ${info.botUsername} 已绑定「${info.chatTitle}」`
    };
  } catch (err) {
    testStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : '连接测试失败'
    };
  } finally {
    testing.value = false;
  }
}
function openGuidePage() {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('guide.html') });
  } else {
    window.open('guide.html', '_blank', 'noopener');
  }
}
</script>

<template>
  <div v-if="visible" class="drawer-mask" @click.self="emit('close')">
    <div class="drawer-panel">
      <div class="modal-header">
        <h3 class="modal-title">Telegram 存储配置</h3>
        <div class="h-row">
          <ToolbarIconButton icon="guide" label="详细教程" @click="openGuidePage" />
          <ToolbarIconButton icon="close" label="关闭" @click="emit('close')" />
        </div>
      </div>

      <div class="drawer-body">
        <div class="guide-box">
          <div class="guide-title">3 步零成本接入 Telegram 无限网盘</div>
          <div class="guide-step">
            1. 在 Telegram 找 <strong>@BotFather</strong> 发送 <code>/newbot</code> 获取 Bot Token。
            <GuideScreenshotTip
              src="./guides/botfather-token.svg"
              title="@BotFather: /newbot & Copy HTTP API Token"
            />
          </div>
          <div class="guide-step">
            2. 新建私有频道（Private Channel），点频道右上角铅笔 ✎ → Administrators → 添加机器人并点右上角 ✓ 保存。
            <GuideScreenshotTip
              src="./guides/tg-channel-admin.svg"
              title="5 Steps: Pencil Edit -> Administrators -> Blue Person+ -> Search Bot -> Checkmark"
            />
          </div>
          <div class="guide-step">3. 填写频道 Chat ID（通常为 <code>-100xxxxxxxxxx</code>）后点击“测试连接”。</div>
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-bot-token">Bot Token</label>
          <el-input
            id="cfg-bot-token"
            v-model="botToken"
            type="password"
            show-password
            clearable
            class="form-control"
            placeholder="例如 123456789:AAH..."
            @blur="persistNow"
            @change="persistNow"
          />
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-chat-id">频道 Chat ID</label>
          <el-input
            id="cfg-chat-id"
            v-model="chatId"
            clearable
            class="form-control"
            placeholder="例如 -1001234567890"
            @blur="persistNow"
            @change="persistNow"
          />
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-chunk-size">分片大小 (MB)</label>
          <el-input-number
            id="cfg-chunk-size"
            v-model="chunkSizeMB"
            :min="5"
            :max="19"
            controls-position="right"
            class="form-control"
            @change="persistNow"
          />
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-default-folder">默认入库目录</label>
          <el-select
            id="cfg-default-folder"
            v-model="defaultFolderId"
            class="form-control"
            @change="persistNow"
          >
            <el-option :value="0" label="全部文件（根目录）" />
            <el-option
              v-for="folder in folders"
              :key="folder.id"
              :value="folder.id!"
              :label="folder.name"
            />
          </el-select>
        </div>

        <div class="h-row drawer-actions">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="testing"
            @click="handleTestConnection"
          >
            {{ testing ? '测试中...' : '测试连接并保存' }}
          </button>
          <button type="button" class="ctl-btn" @click="persistNow">立即保存</button>
        </div>

        <div
          v-if="testStatus"
          class="status-banner"
          :class="testStatus.ok ? 'status-ok' : 'status-err'"
        >
          {{ testStatus.text }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.drawer-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.4);
  display: flex;
  justify-content: flex-end;
  z-index: 950;
}

.drawer-panel {
  width: 400px;
  max-width: 100%;
  height: 100%;
  background: #ffffff;
  border-left: 1px solid #e5e7eb;
  padding: 10px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.drawer-body {
  display: flex;
  flex-direction: column;
}

.guide-box {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 10px;
  color: #0369a1;
}

.guide-title {
  font-weight: 600;
  margin-bottom: 6px;
}

.guide-step {
  margin-bottom: 4px;
  line-height: 1.5;
}

.guide-step:last-child {
  margin-bottom: 0;
}

.form-row {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.form-label {
  width: 100px;
  margin-right: 10px;
}

.form-control {
  flex: 1;
  min-width: 0;
}

.drawer-actions {
  margin-bottom: 10px;
}

.status-banner {
  padding: 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.status-ok {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.status-err {
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #9f1239;
}
</style>

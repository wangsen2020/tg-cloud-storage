<script setup lang="ts">
import { uiMessages } from '../../shared/i18n/messages/ui';
import { editorText as t } from '../../shared/i18n/editor';
import { RichMessage } from '../../shared/i18n/RichMessage';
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
      text: t.connected(info.botUsername, info.chatTitle)
    };
  } catch (err) {
    testStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : t.connectionFailed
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
        <h3 class="modal-title">{{ t.settings }}</h3>
        <div class="h-row">
          <ToolbarIconButton icon="guide" :label="t.guide" @click="openGuidePage" />
          <ToolbarIconButton icon="close" :label="t.close" @click="emit('close')" />
        </div>
      </div>

      <div class="drawer-body">
        <div class="guide-box">
          <div class="guide-title">{{ t.setup }}</div>
          <div class="guide-step">
            <RichMessage :text="t.createBotHelp" />
            <GuideScreenshotTip
              src="./guides/botfather-token.svg"
              :title="uiMessages.page.bot"
            />
          </div>
          <div class="guide-step">
            {{ t.second }}
            <GuideScreenshotTip
              src="./guides/tg-channel-admin.svg"
              :title="uiMessages.page.admin"
            />
          </div>
          <div class="guide-step"><RichMessage :text="t.enterIdHelp" /></div>
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-bot-token">{{ uiMessages.page.token }}</label>
          <el-input
            id="cfg-bot-token"
            v-model="botToken"
            type="password"
            show-password
            clearable
            class="form-control"
            :placeholder="t.tokenPlaceholder"
            @blur="persistNow"
            @change="persistNow"
          />
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-chat-id">{{ t.chatId }}</label>
          <el-input
            id="cfg-chat-id"
            v-model="chatId"
            clearable
            class="form-control"
            :placeholder="t.chatPlaceholder"
            @blur="persistNow"
            @change="persistNow"
          />
        </div>

        <div class="form-row">
          <label class="ctl-label form-label" for="cfg-chunk-size">{{ t.chunkSize }}</label>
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
          <label class="ctl-label form-label" for="cfg-default-folder">{{ t.defaultFolder }}</label>
          <el-select
            id="cfg-default-folder"
            v-model="defaultFolderId"
            class="form-control"
            @change="persistNow"
          >
            <el-option :value="0" :label="t.root" />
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
            {{ testing ? t.testing : t.test }}
          </button>
          <button type="button" class="ctl-btn" @click="persistNow">{{ t.saveNow }}</button>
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
  height: auto;
  white-space: normal;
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

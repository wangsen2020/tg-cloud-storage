<script setup lang="ts">
import { uiMessages } from '../../shared/i18n/messages/ui';
import { setupText as t } from '../../shared/i18n/setup';
import { RichMessage } from '../../shared/i18n/RichMessage';
import { onMounted, ref, watch } from 'vue';
import type { TgConfig } from '../../shared/types';
import type { AutoSetupResult, RuntimeResponse, TgWebLoginStatus } from '../../shared/messages';
import {
  TelegramBotAdapter,
  type BotProfile,
  type DetectedChat
} from '../../storage/adapters/telegram';
import { saveConfig } from '../../storage/config';
import GuideScreenshotTip from './GuideScreenshotTip.vue';

const props = defineProps<{
  config: TgConfig;
}>();

const emit = defineEmits<{
  (e: 'updated', config: TgConfig): void;
  (e: 'complete'): void;
  (e: 'skip'): void;
}>();

const step = ref<1 | 2 | 3 | 4>(1);
const botToken = ref(props.config.botToken);
const chatId = ref(props.config.chatId);
const chunkSizeMB = ref(props.config.chunkSizeMB);

// Collision-free random naming helpers (TGVault_xxxx)
function makeRandTag(): string {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

const brandTag = ref(makeRandTag());
const suggestedDisplayName = () => `TGVault_${brandTag.value}`;
const suggestedUsername = () => `tgvault_${brandTag.value.toLowerCase()}_bot`;
const suggestedChannelName = () => `TGVault_Drive_${brandTag.value}`;
const copiedSuggestion = ref(false);

function regenerateBrandNames() {
  brandTag.value = makeRandTag();
  copiedSuggestion.value = false;
}

async function copySuggestedUsername() {
  try {
    await navigator.clipboard.writeText(suggestedUsername());
    copiedSuggestion.value = true;
    setTimeout(() => {
      copiedSuggestion.value = false;
    }, 1800);
  } catch {
    copiedSuggestion.value = false;
  }
}

// One-click full automation state
const autoRunning = ref(false);
const autoStatus = ref<{ ok: boolean; text: string } | null>(null);

// Step 1 state
const checkingLogin = ref(false);
const loginStatus = ref<TgWebLoginStatus>({ state: 'no_tab' });

// Step 2 state
const verifyingToken = ref(false);
const botProfile = ref<BotProfile | null>(null);
const tokenError = ref<string | null>(null);

// Step 3 state
const detectingChats = ref(false);
const detectedChats = ref<DetectedChat[]>([]);
const chatDetectError = ref<string | null>(null);
const copiedBotUser = ref(false);

// Step 4 state
const testingConn = ref(false);
const finalStatus = ref<{ ok: boolean; text: string } | null>(null);

watch(
  () => props.config,
  (next) => {
    botToken.value = next.botToken;
    chatId.value = next.chatId;
    chunkSizeMB.value = next.chunkSizeMB;
  },
  { deep: true }
);

async function persistFields(): Promise<TgConfig> {
  const saved = await saveConfig({
    botToken: botToken.value,
    chatId: chatId.value,
    chunkSizeMB: Number(chunkSizeMB.value)
  });
  emit('updated', saved);
  return saved;
}

function openExternal(url: string) {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    void chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

function openGuidePage() {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('guide.html') });
  } else {
    window.open('guide.html', '_blank', 'noopener');
  }
}

async function ensureBotProfile() {
  const token = botToken.value.trim();
  if (!token || botProfile.value) return;
  try {
    const adapter = new TelegramBotAdapter({ botToken: token, chatId: '', chunkSizeMB: 18 });
    botProfile.value = await adapter.verifyBotToken();
  } catch {
    // silent fallback until explicit verification
  }
}

async function copyBotUsername() {
  if (!botProfile.value?.username) return;
  try {
    await navigator.clipboard.writeText(botProfile.value.username);
    copiedBotUser.value = true;
    setTimeout(() => {
      copiedBotUser.value = false;
    }, 1800);
  } catch {
    copiedBotUser.value = false;
  }
}

async function checkTgLogin() {
  checkingLogin.value = true;
  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      loginStatus.value = { state: 'no_tab' };
      return;
    }
    const res = (await chrome.runtime.sendMessage({
      type: 'CHECK_TG_WEB_LOGIN'
    })) as RuntimeResponse<TgWebLoginStatus>;
    loginStatus.value = res?.ok && res.data ? res.data : { state: 'no_tab' };
  } catch {
    loginStatus.value = { state: 'no_tab' };
  } finally {
    checkingLogin.value = false;
  }
}

async function runAutoSetup(mode: 'full' | 'channel_only') {
  autoRunning.value = true;
  autoStatus.value = {
    ok: true,
    text:
      mode === 'full'
        ? t.starting
        : t.startingChannel
  };

  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      throw new Error(t.extensionRequired);
    }

    if (mode === 'channel_only') {
      await ensureBotProfile();
      if (!botProfile.value?.username) {
        throw new Error(t.invalidBot);
      }
    }

    const res = (await chrome.runtime.sendMessage({
      type: 'AUTO_SETUP_TG_WEB',
      payload: {
        mode,
        botDisplayName: suggestedDisplayName(),
        botUsername: suggestedUsername(),
        channelName: suggestedChannelName(),
        existingBotUsername: botProfile.value?.username
      }
    })) as RuntimeResponse<AutoSetupResult>;

    if (!res?.ok) {
      throw new Error(res?.error || t.autoFailed);
    }

    if (res.data.botToken) {
      botToken.value = res.data.botToken;
    }
    const saved = await persistFields();
    const adapter = new TelegramBotAdapter(saved);
    if (!botProfile.value) {
      botProfile.value = await adapter.verifyBotToken().catch(() => null);
    }

    // Resolve the newly created channel ID
    let resolvedChat: DetectedChat | null = null;
    for (const cand of res.data.chatCandidates) {
      resolvedChat = await adapter.tryResolveChat(cand);
      if (resolvedChat) break;
    }
    if (!resolvedChat) {
      const updates = await adapter.detectRecentChats().catch(() => []);
      resolvedChat =
        updates.find((c) => c.type === 'channel' || c.type === 'supergroup') || updates[0] || null;
    }

    if (resolvedChat) {
      chatId.value = resolvedChat.id;
      await persistFields();
      autoStatus.value = {
        ok: true,
        text: t.autoDone(resolvedChat.title, res.data.botUsername)
      };
      setTimeout(() => emit('complete'), 800);
      return;
    }

    step.value = 3;
    autoStatus.value = {
      ok: false,
      text: t.needsChat
    };
  } catch (err) {
    autoStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : t.incomplete
    };
  } finally {
    autoRunning.value = false;
  }
}

async function handleVerifyToken() {
  tokenError.value = null;
  botProfile.value = null;
  verifyingToken.value = true;
  try {
    const saved = await persistFields();
    const adapter = new TelegramBotAdapter(saved);
    botProfile.value = await adapter.verifyBotToken();
  } catch (err) {
    tokenError.value = err instanceof Error ? err.message : t.tokenFailed;
  } finally {
    verifyingToken.value = false;
  }
}

async function fetchWebChatCandidates(): Promise<string[]> {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return [];
  try {
    const res = (await chrome.runtime.sendMessage({
      type: 'GET_TG_WEB_CHAT_CANDIDATES'
    })) as RuntimeResponse<string[]>;
    return res?.ok && Array.isArray(res.data) ? res.data : [];
  } catch {
    return [];
  }
}

async function handleDetectChats() {
  chatDetectError.value = null;
  detectingChats.value = true;
  try {
    const saved = await persistFields();
    const adapter = new TelegramBotAdapter(saved);
    const [updatesRes, candidates] = await Promise.all([
      adapter.detectRecentChats().catch((err) => ({ err })),
      fetchWebChatCandidates()
    ]);

    if (!Array.isArray(updatesRes) && candidates.length === 0) {
      throw updatesRes.err;
    }

    const merged = new Map<string, DetectedChat>();
    if (Array.isArray(updatesRes)) {
      for (const item of updatesRes) {
        merged.set(item.id, item);
      }
    }

    for (const candId of candidates) {
      if (merged.has(candId)) continue;
      const resolved = await adapter.tryResolveChat(candId);
      if (resolved) {
        merged.set(resolved.id, resolved);
      }
    }

    const list = Array.from(merged.values());
    detectedChats.value = list;

    if (list.length === 0) {
      if (candidates.length > 0) {
        const botTip = botProfile.value?.username
          ? t.adminTip(botProfile.value.username)
          : '';
        chatDetectError.value = t.noAccess(candidates[0], botTip);
      } else {
        chatDetectError.value =
          t.noChannel;
      }
    } else if (!chatId.value) {
      const preferred =
        list.find((c) => c.type === 'channel' || c.type === 'supergroup') || list[0];
      chatId.value = preferred.id;
      await persistFields();
    }
  } catch (err) {
    chatDetectError.value = err instanceof Error ? err.message : t.channelsFailed;
  } finally {
    detectingChats.value = false;
  }
}

async function pickDetectedChat(chat: DetectedChat) {
  chatId.value = chat.id;
  await persistFields();
}

async function handleFinalTestAndEnter() {
  finalStatus.value = null;
  testingConn.value = true;
  try {
    const saved = await persistFields();
    const adapter = new TelegramBotAdapter(saved);
    const info = await adapter.testConnection();
    finalStatus.value = {
      ok: true,
      text: t.connected(info.botUsername, info.chatTitle)
    };
    setTimeout(() => emit('complete'), 550);
  } catch (err) {
    finalStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : t.connectionFailed
    };
  } finally {
    testingConn.value = false;
  }
}

watch(step, (nextStep) => {
  if (nextStep === 3) {
    void ensureBotProfile();
  }
});

onMounted(() => {
  void checkTgLogin();
  if (props.config.botToken) {
    void ensureBotProfile();
  }
  if (props.config.botToken && !props.config.chatId) {
    step.value = 3;
  }
});
</script>

<template>
  <div class="wizard-wrap">
    <div class="wizard-card">
      <!-- Header -->
      <div class="wizard-head">
        <div class="wizard-title-col">
          <h2 class="wizard-title">{{ t.title }}</h2>
          <div class="wizard-sub">
            {{ t.privacy }}
          </div>
        </div>
        <div class="h-row">
          <button type="button" class="ctl-btn" @click="openGuidePage">{{ t.guide }}</button>
          <button type="button" class="ctl-btn" @click="emit('skip')">{{ t.skip }}</button>
        </div>
      </div>

      <!-- One-Click Full Automation Card -->
      <div class="auto-hero">
        <div class="auto-head">
          <span class="auto-title">{{ t.automatic }}</span>
          <span class="auto-login-tag" :class="loginStatus.state === 'logged_in' ? 'tag-ok' : 'tag-warn'">
            {{
              checkingLogin
                ? t.checkingTelegram
                : loginStatus.state === 'logged_in'
                  ? t.loggedIn
                  : t.loginRequired
            }}
          </span>
        </div>
        <div class="auto-desc">
          <RichMessage :text="t.autoInfoHelp" :values="{ suggestedUsername: suggestedUsername(), suggestedChannelName: suggestedChannelName() }" />
        </div>
        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="autoRunning"
            @click="runAutoSetup('full')"
          >
            {{ autoRunning ? t.running : t.run }}
          </button>
          <button
            v-if="botToken.trim()"
            type="button"
            class="ctl-btn"
            :disabled="autoRunning"
            @click="runAutoSetup('channel_only')"
          >
            {{ t.channelOnly }}
          </button>
          <button
            type="button"
            class="ctl-btn"
            @click="openExternal('https://web.telegram.org/k/')"
          >
            {{ t.openTelegram }}
          </button>
          <button
            type="button"
            class="ctl-btn"
            :disabled="checkingLogin"
            @click="checkTgLogin"
          >
            {{ checkingLogin ? t.checking : t.check }}
          </button>
        </div>
        <div
          v-if="autoStatus"
          class="status-card auto-status"
          :class="autoStatus.ok ? 'card-ok' : 'card-err'"
        >
          {{ autoStatus.text }}
        </div>
      </div>

      <!-- Manual / Step-by-Step Tabs -->
      <div class="manual-head">
        <span class="manual-title">{{ t.manual }}</span>
        <button type="button" class="ctl-btn" @click="openGuidePage">{{ t.detailedGuide }}</button>
      </div>

      <div class="h-row step-bar">
        <button
          v-for="item in [
            { num: 1 as const, label: t.stepLogin },
            { num: 2 as const, label: t.stepBot },
            { num: 3 as const, label: t.stepChannel },
            { num: 4 as const, label: t.stepTest }
          ]"
          :key="item.num"
          type="button"
          class="ctl-btn step-tab"
          :class="{ 'ctl-btn-active': step === item.num }"
          @click="step = item.num"
        >
          {{ item.label }}
        </button>
      </div>

      <!-- Step 1 -->
      <div v-if="step === 1" class="step-panel">
        <div class="panel-heading">
          {{ t.loginHeading }}
          <GuideScreenshotTip
            src="./guides/tg-web-login.svg"
            :title="uiMessages.page.login"
          />
        </div>
        <div class="panel-desc">
          <RichMessage :text="t.loginInfoHelp" />
        </div>
        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            @click="openExternal('https://web.telegram.org/k/')"
          >
            {{ t.signIn }}
          </button>
          <button type="button" class="ctl-btn" @click="step = 2">{{ t.nextToken }}</button>
        </div>
      </div>

      <!-- Step 2 -->
      <div v-else-if="step === 2" class="step-panel">
        <div class="panel-heading">
          {{ t.botHeading }}
          <GuideScreenshotTip
            src="./guides/botfather-token.svg"
            :title="uiMessages.page.bot"
          />
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-rand-username">{{ t.suggestion }}</label>
          <input
            id="ob-rand-username"
            :value="suggestedUsername()"
            readonly
            type="text"
            class="ctl-input field-input"
          />
          <button type="button" class="ctl-btn" @click="copySuggestedUsername">
            {{ copiedSuggestion ? t.copied : t.copyUsername }}
          </button>
          <button type="button" class="ctl-btn" @click="regenerateBrandNames">{{ t.regenerate }}</button>
          <button
            type="button"
            class="ctl-btn"
            @click="openExternal('https://web.telegram.org/k/#@BotFather')"
          >
            {{ t.openBot }}
          </button>
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-bot-token">{{ uiMessages.page.token }}</label>
          <input
            id="ob-bot-token"
            v-model="botToken"
            type="password"
            class="ctl-input field-input"
            :placeholder="t.tokenPlaceholder"
            @blur="persistFields"
            @change="persistFields"
          />
          <button
            type="button"
            class="ctl-btn"
            :disabled="verifyingToken || !botToken.trim()"
            @click="handleVerifyToken"
          >
            {{ verifyingToken ? t.verifying : t.verify }}
          </button>
        </div>

        <div v-if="botProfile" class="status-card card-ok">
          <RichMessage :text="t.verifiedHelp" :values="{ username: botProfile.username, firstName: botProfile.firstName }" />
        </div>
        <div v-else-if="tokenError" class="status-card card-err">{{ tokenError }}</div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 1">{{ t.previous }}</button>
          <button type="button" class="ctl-btn ctl-btn-primary" @click="step = 3">
            {{ t.nextChannel }}
          </button>
        </div>
      </div>

      <!-- Step 3 -->
      <div v-else-if="step === 3" class="step-panel">
        <div class="panel-heading">
          {{ t.channelHeading }}
          <GuideScreenshotTip
            src="./guides/tg-channel-admin.svg"
            :title="uiMessages.page.admin"
          />
        </div>

        <div v-if="botProfile" class="h-row form-line">
          <label class="ctl-label field-label" for="ob-my-bot-user">{{ t.yourBot }}</label>
          <input
            id="ob-my-bot-user"
            :value="botProfile.username"
            readonly
            type="text"
            class="ctl-input field-input"
          />
          <button type="button" class="ctl-btn" @click="copyBotUsername">
            {{ copiedBotUser ? t.copied : t.copyHandle }}
          </button>
          <span class="ctl-label hint-warn">{{ t.adminHint }}</span>
        </div>

        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="detectingChats || !botToken.trim()"
            @click="handleDetectChats"
          >
            {{ detectingChats ? t.reading : t.detect }}
          </button>
          <button
            type="button"
            class="ctl-btn"
            :disabled="autoRunning || !botToken.trim()"
            @click="runAutoSetup('channel_only')"
          >
            {{ autoRunning ? t.creating : t.create }}
          </button>
          <button type="button" class="ctl-btn" @click="openGuidePage">{{ t.manualGuide }}</button>
        </div>

        <div v-if="detectedChats.length > 0" class="chat-list">
          <div
            v-for="c in detectedChats"
            :key="c.id"
            class="chat-item"
            :class="{ 'chat-selected': chatId === c.id }"
          >
            <div class="chat-meta">
              <span class="chat-title">{{ c.title }}</span>
              <span class="chat-id">{{ c.type }} · ID: {{ c.id }}</span>
            </div>
            <button
              type="button"
              class="ctl-btn"
              :class="{ 'ctl-btn-primary': chatId !== c.id, 'ctl-btn-active': chatId === c.id }"
              @click="pickDetectedChat(c)"
            >
              {{ chatId === c.id ? t.selected : t.useChannel }}
            </button>
          </div>
        </div>

        <div v-if="chatDetectError" class="status-card card-err">{{ chatDetectError }}</div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-chat-id">{{ t.chatId }}</label>
          <input
            id="ob-chat-id"
            v-model="chatId"
            type="text"
            class="ctl-input field-input"
            :placeholder="t.chatPlaceholder"
            @blur="persistFields"
            @change="persistFields"
          />
        </div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 2">{{ t.previous }}</button>
          <button type="button" class="ctl-btn ctl-btn-primary" @click="step = 4">
            {{ t.nextTest }}
          </button>
        </div>
      </div>

      <!-- Step 4 -->
      <div v-else class="step-panel">
        <div class="panel-heading">{{ t.testHeading }}</div>
        <div class="summary-box">
          <div class="summary-line">
            <span class="summary-k">{{ uiMessages.page.token }}</span>
            <span>{{ botToken ? `${botToken.slice(0, 10)}******` : t.missing }}</span>
          </div>
          <div class="summary-line">
            <span class="summary-k">{{ t.chatIdLabel }}</span>
            <span>{{ chatId || t.missing }}</span>
          </div>
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-chunk-mb">{{ t.chunkSize }}</label>
          <input
            id="ob-chunk-mb"
            v-model.number="chunkSizeMB"
            type="number"
            min="5"
            max="19"
            class="ctl-input field-input"
            @blur="persistFields"
            @change="persistFields"
          />
          <span class="ctl-label">{{ t.chunkHint }}</span>
        </div>

        <div v-if="!botToken.trim() || !chatId.trim()" class="status-card card-warn">
          <div class="warn-line">
            {{
              !botToken.trim()
                ? t.missingToken
                : t.missingChat
            }}
          </div>
          <div class="h-row">
            <button
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="step = !botToken.trim() ? 2 : 3"
            >
              {{ !botToken.trim() ? t.returnToken : t.returnChat }}
            </button>
          </div>
        </div>

        <div v-if="finalStatus" class="status-card" :class="finalStatus.ok ? 'card-ok' : 'card-err'">
          {{ finalStatus.text }}
        </div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 3">{{ t.previous }}</button>
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="testingConn || !botToken.trim() || !chatId.trim()"
            @click="handleFinalTestAndEnter"
          >
            {{ testingConn ? t.testing : t.connect }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wizard-wrap {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  background: #f8fafc;
}

.wizard-card {
  width: 100%;
  max-width: 820px;
  min-width: 0;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
}

.wizard-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding-bottom: 10px;
  border-bottom: 1px solid #e5e7eb;
  margin-bottom: 10px;
}

.wizard-title-col {
  flex: 1;
  min-width: 240px;
  margin-right: 10px;
  margin-bottom: 6px;
}

.wizard-title {
  font-size: 15px;
  font-weight: 700;
  color: #111827;
  margin: 0 0 4px 0;
}

.wizard-sub {
  font-size: 12px;
  color: #6b7280;
}

.auto-hero {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 10px;
}

.auto-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.auto-title {
  font-size: 13px;
  font-weight: 700;
  color: #0369a1;
  margin-right: 10px;
}

.auto-login-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}

.tag-ok {
  background: #dcfce7;
  color: #15803d;
}

.tag-warn {
  background: #fef3c7;
  color: #b45309;
}

.auto-desc {
  color: #0c4a6e;
  line-height: 1.5;
  margin-bottom: 10px;
}

.auto-status {
  margin-top: 8px;
  margin-bottom: 0;
}

.manual-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.manual-title {
  font-weight: 600;
  color: #374151;
}

.step-bar {
  flex-wrap: wrap;
  margin-bottom: 0;
}

.step-tab {
  margin-bottom: 10px;
}

.step-panel {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 10px;
  background: #ffffff;
}

.panel-heading {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
  margin-bottom: 8px;
}

.panel-desc {
  color: #4b5563;
  line-height: 1.6;
  margin-bottom: 10px;
}

.status-card {
  padding: 10px;
  border-radius: 6px;
  margin-bottom: 10px;
  line-height: 1.5;
}

.card-ok {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.card-warn {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
}

.warn-line {
  margin-bottom: 8px;
}

.card-err {
  background: #fff1f2;
  border: 1px solid #fecdd3;
  color: #9f1239;
}

.action-row {
  flex-wrap: wrap;
  margin-bottom: 0;
}

.action-row > * {
  margin-bottom: 10px;
}

.form-line {
  flex-wrap: wrap;
  margin-bottom: 0;
}

.form-line > * {
  margin-bottom: 10px;
}

.field-label {
  width: 110px;
  white-space: normal;
  height: auto;
}

.field-input {
  flex: 1;
  min-width: 140px;
}

.form-line > .ctl-label:not(.field-label) {
  white-space: normal;
  height: auto;
  max-width: 100%;
}

.hint-warn {
  color: #b45309;
}

.chat-list {
  display: flex;
  flex-direction: column;
  margin-bottom: 10px;
}

.chat-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  margin-bottom: 10px;
}

.chat-item:last-child {
  margin-bottom: 0;
}

.chat-selected {
  border-color: #06a7ff;
  background: #f0f9ff;
}

.chat-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-right: 10px;
}

.chat-title {
  font-weight: 600;
  color: #111827;
}

.chat-id {
  font-size: 11px;
  color: #6b7280;
}

.summary-box {
  background: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 10px;
}

.summary-line {
  margin-bottom: 4px;
}

.summary-line:last-child {
  margin-bottom: 0;
}

.summary-k {
  margin-right: 5px;
  font-weight: 600;
  color: #374151;
}

.nav-row, .wizard-head > .h-row {
  flex-wrap: wrap;
  margin-top: -10px;
}
.nav-row > button, .wizard-head > .h-row > button {
  margin-top: 10px;
}

.nav-row {
  padding-top: 10px;
  border-top: 1px solid #f3f4f6;
}
@media (max-width: 740px) {
  .step-tab { flex: 1 0 40%; height: auto; min-height: 30px; line-height: 1.3; white-space: normal; }
  .form-line .field-label { width: 100%; margin-bottom: 5px; }
  .step-tab:nth-child(even) { margin-right: 0; }
  .wizard-card { overflow-wrap: anywhere; }
}
</style>

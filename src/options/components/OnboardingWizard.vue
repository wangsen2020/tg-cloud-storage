<script setup lang="ts">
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
        ? '正在切换到 Telegram Web K 执行一步到位自动配置（创建 Bot + 建私有频道 + 加管理员），请勿关闭页面...'
        : '正在切换到 Telegram Web K 自动新建私有频道并绑定当前机器人...'
  };

  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
      throw new Error('需要在 Chrome 扩展环境中运行自动配置');
    }

    if (mode === 'channel_only') {
      await ensureBotProfile();
      if (!botProfile.value?.username) {
        throw new Error('当前 Bot Token 无法读取机器人用户名，请先验证 Token 或选择全自动模式');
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
      throw new Error(res?.error || '自动配置失败');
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
        text: `一步到位配置成功！已绑定「${resolvedChat.title}」（${res.data.botUsername}），正在进入云盘...`
      };
      setTimeout(() => emit('complete'), 800);
      return;
    }

    step.value = 3;
    autoStatus.value = {
      ok: false,
      text: `Bot 与频道已创建，但暂未读取到频道 ID，请在第 3 步点击「自动获取频道 Chat ID」完成最后一步。`
    };
  } catch (err) {
    autoStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : '自动配置未完成，请点击「打开详细图文教程」手动完成'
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
    tokenError.value = err instanceof Error ? err.message : 'Token 校验失败';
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
          ? `（请在管理员搜索 ${botProfile.value.username}，勿搜频道名）`
          : '';
        chatDetectError.value = `已在 Telegram Web 检测到频道（${candidates[0]}），但当前机器人尚无访问权限${botTip}。`;
      } else {
        chatDetectError.value =
          '暂未检测到频道，可点击上方「一键自动建频道」或在 Telegram Web 打开频道后重试。';
      }
    } else if (!chatId.value) {
      const preferred =
        list.find((c) => c.type === 'channel' || c.type === 'supergroup') || list[0];
      chatId.value = preferred.id;
      await persistFields();
    }
  } catch (err) {
    chatDetectError.value = err instanceof Error ? err.message : '获取频道列表失败';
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
      text: `绑定成功！机器人 ${info.botUsername} 已连接至「${info.chatTitle}」`
    };
    setTimeout(() => emit('complete'), 550);
  } catch (err) {
    finalStatus.value = {
      ok: false,
      text: err instanceof Error ? err.message : '连接测试失败，请检查 Token 与 Chat ID'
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
          <h2 class="wizard-title">欢迎使用 TG Cloud Drive — 一键接入免费无限私人云盘</h2>
          <div class="wizard-sub">
            所有凭证与文件只存在于你的浏览器与你自己的 Telegram 私有频道，不经过任何第三方服务器。
          </div>
        </div>
        <div class="h-row">
          <button type="button" class="ctl-btn" @click="openGuidePage">完整图文教程</button>
          <button type="button" class="ctl-btn" @click="emit('skip')">跳过引导</button>
        </div>
      </div>

      <!-- One-Click Full Automation Card -->
      <div class="auto-hero">
        <div class="auto-head">
          <span class="auto-title">一步到位全自动配置（推荐）</span>
          <span class="auto-login-tag" :class="loginStatus.state === 'logged_in' ? 'tag-ok' : 'tag-warn'">
            {{
              checkingLogin
                ? '正在检测 Telegram Web...'
                : loginStatus.state === 'logged_in'
                  ? 'Telegram Web 已登录'
                  : '需先登录 Telegram Web K'
            }}
          </span>
        </div>
        <div class="auto-desc">
          已登录 <code>web.telegram.org/k/</code> 后，插件可自动代你完成：向 <strong>@BotFather</strong> 申请专属机器人（<code>{{ suggestedUsername() }}</code>）→ 新建私有频道（<code>{{ suggestedChannelName() }}</code>）→ 添加机器人为管理员并绑定。
        </div>
        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="autoRunning"
            @click="runAutoSetup('full')"
          >
            {{ autoRunning ? '正在自动配置中...' : '一键全自动配置（建 Bot + 建频道 + 绑定）' }}
          </button>
          <button
            v-if="botToken.trim()"
            type="button"
            class="ctl-btn"
            :disabled="autoRunning"
            @click="runAutoSetup('channel_only')"
          >
            仅自动建频道并绑定当前 Bot
          </button>
          <button
            type="button"
            class="ctl-btn"
            @click="openExternal('https://web.telegram.org/k/')"
          >
            打开 Telegram Web
          </button>
          <button
            type="button"
            class="ctl-btn"
            :disabled="checkingLogin"
            @click="checkTgLogin"
          >
            {{ checkingLogin ? '检测中...' : '检测登录态' }}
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
        <span class="manual-title">或按步骤手动配置 / 微调参数</span>
        <button type="button" class="ctl-btn" @click="openGuidePage">查看独立详细图文教程</button>
      </div>

      <div class="h-row step-bar">
        <button
          v-for="item in [
            { num: 1 as const, label: '1. 登录 Telegram' },
            { num: 2 as const, label: '2. 填写 Bot Token' },
            { num: 3 as const, label: '3. 绑定私有频道' },
            { num: 4 as const, label: '4. 测试并启用' }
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
          第 1 步：确认浏览器已登录 Telegram Web K
          <GuideScreenshotTip
            src="./guides/tg-web-login.svg"
            title="Telegram Web Login Screen (English UI)"
          />
        </div>
        <div class="panel-desc">
          打开 <code>https://web.telegram.org/k/</code> 扫码或用手机号登录。完成后可直接使用上方「一键全自动配置」，或继续按下方第 2～4 步手动填入参数。
        </div>
        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            @click="openExternal('https://web.telegram.org/k/')"
          >
            打开 Telegram Web 登录
          </button>
          <button type="button" class="ctl-btn" @click="step = 2">下一步：填写 Bot Token</button>
        </div>
      </div>

      <!-- Step 2 -->
      <div v-else-if="step === 2" class="step-panel">
        <div class="panel-heading">
          第 2 步：创建机器人并粘贴 HTTP API Token
          <GuideScreenshotTip
            src="./guides/botfather-token.svg"
            title="@BotFather: /newbot & Copy HTTP API Token"
          />
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-rand-username">防重名推荐</label>
          <input
            id="ob-rand-username"
            :value="suggestedUsername()"
            readonly
            type="text"
            class="ctl-input field-input"
          />
          <button type="button" class="ctl-btn" @click="copySuggestedUsername">
            {{ copiedSuggestion ? '已复制' : '复制用户名' }}
          </button>
          <button type="button" class="ctl-btn" @click="regenerateBrandNames">换一组</button>
          <button
            type="button"
            class="ctl-btn"
            @click="openExternal('https://web.telegram.org/k/#@BotFather')"
          >
            打开 @BotFather
          </button>
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-bot-token">Bot Token</label>
          <input
            id="ob-bot-token"
            v-model="botToken"
            type="password"
            class="ctl-input field-input"
            placeholder="粘贴形如 123456789:AAH... 的 Token"
            @blur="persistFields"
            @change="persistFields"
          />
          <button
            type="button"
            class="ctl-btn"
            :disabled="verifyingToken || !botToken.trim()"
            @click="handleVerifyToken"
          >
            {{ verifyingToken ? '验证中...' : '验证 Token' }}
          </button>
        </div>

        <div v-if="botProfile" class="status-card card-ok">
          验证通过！已识别机器人：<strong>{{ botProfile.username }}</strong>（{{ botProfile.firstName }}）
        </div>
        <div v-else-if="tokenError" class="status-card card-err">{{ tokenError }}</div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 1">上一步</button>
          <button type="button" class="ctl-btn ctl-btn-primary" @click="step = 3">
            下一步：绑定私有频道
          </button>
        </div>
      </div>

      <!-- Step 3 -->
      <div v-else-if="step === 3" class="step-panel">
        <div class="panel-heading">
          第 3 步：绑定私有频道与管理员权限
          <GuideScreenshotTip
            src="./guides/tg-channel-admin.svg"
            title="5 Steps: Pencil Edit -> Administrators -> Blue Person+ -> Search Bot -> Checkmark"
          />
        </div>

        <div v-if="botProfile" class="h-row form-line">
          <label class="ctl-label field-label" for="ob-my-bot-user">你的机器人</label>
          <input
            id="ob-my-bot-user"
            :value="botProfile.username"
            readonly
            type="text"
            class="ctl-input field-input"
          />
          <button type="button" class="ctl-btn" @click="copyBotUsername">
            {{ copiedBotUser ? '已复制' : '复制 @用户名' }}
          </button>
          <span class="ctl-label hint-warn">加管理员时请搜此 @用户名（勿搜频道名）</span>
        </div>

        <div class="h-row action-row">
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="detectingChats || !botToken.trim()"
            @click="handleDetectChats"
          >
            {{ detectingChats ? '读取频道消息中...' : '自动获取频道 Chat ID' }}
          </button>
          <button
            type="button"
            class="ctl-btn"
            :disabled="autoRunning || !botToken.trim()"
            @click="runAutoSetup('channel_only')"
          >
            {{ autoRunning ? '自动建频道中...' : '自动建频道并加此机器人' }}
          </button>
          <button type="button" class="ctl-btn" @click="openGuidePage">手动操作图文教程</button>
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
              {{ chatId === c.id ? '已选中' : '使用此频道' }}
            </button>
          </div>
        </div>

        <div v-if="chatDetectError" class="status-card card-err">{{ chatDetectError }}</div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-chat-id">频道 Chat ID</label>
          <input
            id="ob-chat-id"
            v-model="chatId"
            type="text"
            class="ctl-input field-input"
            placeholder="自动识别或手动填写，如 -1001234567890"
            @blur="persistFields"
            @change="persistFields"
          />
        </div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 2">上一步</button>
          <button type="button" class="ctl-btn ctl-btn-primary" @click="step = 4">
            下一步：测试并启用
          </button>
        </div>
      </div>

      <!-- Step 4 -->
      <div v-else class="step-panel">
        <div class="panel-heading">第 4 步：测试连通性并启用你的云盘</div>
        <div class="summary-box">
          <div class="summary-line">
            <span class="summary-k">Bot Token：</span>
            <span>{{ botToken ? `${botToken.slice(0, 10)}******` : '未填写' }}</span>
          </div>
          <div class="summary-line">
            <span class="summary-k">频道 Chat ID：</span>
            <span>{{ chatId || '未填写' }}</span>
          </div>
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-chunk-mb">大文件分片 (MB)</label>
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
          <span class="ctl-label">建议 18 MB（自动分片突破 20MB 下载限制）</span>
        </div>

        <div v-if="!botToken.trim() || !chatId.trim()" class="status-card card-warn">
          <div class="warn-line">
            {{
              !botToken.trim()
                ? '尚未填写 Bot Token，请先使用上方一键自动配置或在第 2 步填写。'
                : '尚未填写频道 Chat ID，无法测试连接。请返回第 3 步自动建频道或获取 Chat ID。'
            }}
          </div>
          <div class="h-row">
            <button
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="step = !botToken.trim() ? 2 : 3"
            >
              {{ !botToken.trim() ? '前往第 2 步填写 Token' : '返回第 3 步获取 Chat ID' }}
            </button>
          </div>
        </div>

        <div v-if="finalStatus" class="status-card" :class="finalStatus.ok ? 'card-ok' : 'card-err'">
          {{ finalStatus.text }}
        </div>

        <div class="h-row nav-row">
          <button type="button" class="ctl-btn" @click="step = 3">上一步</button>
          <button
            type="button"
            class="ctl-btn ctl-btn-primary"
            :disabled="testingConn || !botToken.trim() || !chatId.trim()"
            @click="handleFinalTestAndEnter"
          >
            {{ testingConn ? '正在测试连通性...' : '测试连接并进入云盘' }}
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
  width: 84px;
}

.field-input {
  flex: 1;
  min-width: 140px;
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
  font-weight: 600;
  color: #374151;
}

.nav-row {
  padding-top: 10px;
  border-top: 1px solid #f3f4f6;
}
</style>

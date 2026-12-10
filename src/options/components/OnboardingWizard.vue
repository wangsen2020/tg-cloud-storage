<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import type { TgConfig } from '../../shared/types';
import type { RuntimeResponse, TgWebLoginStatus } from '../../shared/messages';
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

// Step 1 state: Telegram login detection
const checkingLogin = ref(false);
const loginStatus = ref<TgWebLoginStatus>({ state: 'no_tab' });

// Step 2 state: Bot token verification & unique username generator
const verifyingToken = ref(false);
const botProfile = ref<BotProfile | null>(null);
const tokenError = ref<string | null>(null);
const copiedUsername = ref(false);

function makeRandomUsername(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `tgdrive_${rand}_bot`;
}

const suggestedUsername = ref(makeRandomUsername());

function regenerateUsername() {
  suggestedUsername.value = makeRandomUsername();
  copiedUsername.value = false;
}

async function copySuggestedUsername() {
  try {
    await navigator.clipboard.writeText(suggestedUsername.value);
    copiedUsername.value = true;
    setTimeout(() => {
      copiedUsername.value = false;
    }, 1800);
  } catch {
    copiedUsername.value = false;
  }
}

// Step 3 state: Auto-detect private channel
const detectingChats = ref(false);
const detectedChats = ref<DetectedChat[]>([]);
const chatDetectError = ref<string | null>(null);
const copiedBotUser = ref(false);

async function ensureBotProfile() {
  const token = botToken.value.trim();
  if (!token || botProfile.value) return;
  try {
    const adapter = new TelegramBotAdapter({ botToken: token, chatId: '', chunkSizeMB: 18 });
    botProfile.value = await adapter.verifyBotToken();
  } catch {
    // ignore silent lookup failure until user verifies explicitly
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

// Step 4 state: Final connection check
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
    if (res?.ok && res.data) {
      loginStatus.value = res.data;
    } else {
      loginStatus.value = { state: 'no_tab' };
    }
  } catch {
    loginStatus.value = { state: 'no_tab' };
  } finally {
    checkingLogin.value = false;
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
        chatDetectError.value = `已在 Telegram Web 检测到频道（${candidates[0]}），但机器人尚无访问权限。请先将该机器人设为频道管理员（Administrators -> Add Admin）后再重试。`;
      } else {
        chatDetectError.value =
          '暂未检测到频道。请在 Telegram Web 打开你的私有频道（确保已将 Bot 设为管理员并在频道发一条消息如 "hi"）后重试。';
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
    setTimeout(() => {
      emit('complete');
    }, 550);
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
          <h2 class="wizard-title">欢迎使用 TG Cloud Drive — 3 分钟接入免费无限云盘</h2>
          <div class="wizard-sub">
            所有凭证与文件只存在于你的浏览器与你自己的 Telegram 私有频道，不经过任何第三方服务器。
          </div>
        </div>
        <button type="button" class="ctl-btn" @click="emit('skip')">跳过引导，先预览界面</button>
      </div>

      <!-- 4-Step Tabs -->
      <div class="h-row step-bar">
        <button
          v-for="item in [
            { num: 1 as const, label: '1. 登录 Telegram' },
            { num: 2 as const, label: '2. 创建 Bot' },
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

      <!-- Step 1: Telegram Login Check -->
      <div v-if="step === 1" class="step-panel">
        <div class="panel-heading">
          第 1 步：确认浏览器已登录 Telegram（若未登录请先登录）
          <GuideScreenshotTip
            src="./guides/tg-web-login.svg"
            title="Telegram Web Login Screen (English UI)"
          />
        </div>
        <div class="panel-desc">
          接下来需要向 <strong>@BotFather</strong> 申请免费机器人，并新建一个私有频道作为你的云盘仓库。如果你在手机或桌面端已登录 Telegram 也可直接进入下一步。
        </div>

        <div
          class="status-card"
          :class="{
            'card-ok': loginStatus.state === 'logged_in',
            'card-warn': loginStatus.state !== 'logged_in'
          }"
        >
          <template v-if="checkingLogin">正在检测当前浏览器中的 Telegram Web 登录状态...</template>
          <template v-else-if="loginStatus.state === 'logged_in'">
            已检测到你已在浏览器登录 Telegram Web（{{ loginStatus.url }}），可以直接创建 Bot。
          </template>
          <template v-else-if="loginStatus.state === 'not_logged_in'">
            检测到已打开 Telegram Web，但尚未完成账号登录，请先扫码或输入手机号登录。
          </template>
          <template v-else-if="loginStatus.state === 'need_refresh'">
            检测到已打开 Telegram Web 标签页，刷新该标签页即可读取登录态，或直接去对话 @BotFather。
          </template>
          <template v-else>
            尚未检测到已打开的 Telegram Web 登录会话。点击下方按钮打开网页版扫码登录（如使用桌面客户端也可直接点击下一步）。
          </template>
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
            @click="openExternal('https://web.telegram.org/k/')"
          >
            打开 Telegram Web 登录
          </button>
          <button
            type="button"
            class="ctl-btn"
            :disabled="checkingLogin"
            @click="checkTgLogin"
          >
            {{ checkingLogin ? '检测中...' : '重新检测登录状态' }}
          </button>
          <button type="button" class="ctl-btn" @click="step = 2">
            {{ loginStatus.state === 'logged_in' ? '下一步：创建 Bot' : '我已登录客户端，下一步' }}
          </button>
        </div>
      </div>

      <!-- Step 2: Create Bot & Verify Token -->
      <div v-else-if="step === 2" class="step-panel">
        <div class="panel-heading">
          第 2 步：向 @BotFather 免费创建一个云盘机器人
          <GuideScreenshotTip
            src="./guides/botfather-token.svg"
            title="@BotFather: /newbot & Copy HTTP API Token"
          />
        </div>
        <div class="guide-list">
          <div class="guide-item">1. 点击下方按钮打开 <strong>@BotFather</strong>，点击 Start 后发送 <code>/newbot</code>。</div>
          <div class="guide-item">
            2. <strong>第 1 问（显示名称）</strong>：随便起个好记的名字（可中文、可重复，例如 <code>我的私人云盘</code>）。
          </div>
          <div class="guide-item">
            3. <strong>第 2 问（全网唯一用户名）</strong>：必须纯英文/数字/下划线且以 <code>bot</code> 结尾（可直接复制下方随机生成的用户名）。
          </div>
          <div class="guide-item">
            4. 收到带 <code>Use this token to access the HTTP API</code> 的回复后，复制 Token 粘贴到下方并验证。
            <GuideScreenshotTip
              src="./guides/botfather-token.svg"
              title="Where to find and copy HTTP API Token in @BotFather"
            />
          </div>
        </div>

        <div class="h-row form-line">
          <label class="ctl-label field-label" for="ob-rand-username">推荐用户名</label>
          <input
            id="ob-rand-username"
            :value="suggestedUsername"
            readonly
            type="text"
            class="ctl-input field-input"
          />
          <button type="button" class="ctl-btn" @click="copySuggestedUsername">
            {{ copiedUsername ? '已复制' : '复制用户名' }}
          </button>
          <button type="button" class="ctl-btn" @click="regenerateUsername">换一个</button>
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
            @click="openExternal('https://web.telegram.org/k/#@BotFather')"
          >
            在 Telegram Web 打开 @BotFather
          </button>
        </div>

        <!-- @BotFather Chat Preview Diagram -->
        <div class="preview-diagram">
          <div class="diagram-title">@BotFather 对话关键步骤示意（照着发 3 条消息）</div>
          <div class="bubble-row bubble-me">
            <span class="bubble-tag">你</span>
            <span class="bubble-text"><code>/newbot</code></span>
          </div>
          <div class="bubble-row bubble-bot">
            <span class="bubble-tag">BotFather</span>
            <span class="bubble-text">... Please <strong>choose a name</strong> for your bot.</span>
          </div>
          <div class="bubble-row bubble-me">
            <span class="bubble-tag">你</span>
            <span class="bubble-text"><code>我的私人云盘</code>（显示名，可中文）</span>
          </div>
          <div class="bubble-row bubble-bot">
            <span class="bubble-tag">BotFather</span>
            <span class="bubble-text">
              ... <strong>choose a username</strong> ... It must <strong>end in `bot`</strong>.
            </span>
          </div>
          <div class="bubble-row bubble-me">
            <span class="bubble-tag">你</span>
            <span class="bubble-text"><code>{{ suggestedUsername }}</code>（唯一用户名）</span>
          </div>
          <div class="bubble-row bubble-bot">
            <span class="bubble-tag">BotFather</span>
            <span class="bubble-text">
              Done! <strong>Use this token to access the HTTP API:</strong> <code>123456:AAH...</code>
            </span>
          </div>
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

      <!-- Step 3: Create Private Channel & Auto-Detect Chat ID -->
      <div v-else-if="step === 3" class="step-panel">
        <div class="panel-heading">
          第 3 步：新建私有频道并自动识别频道 Chat ID
          <GuideScreenshotTip
            src="./guides/tg-private-channel.svg"
            title="Create Private Channel, Add Bot as Admin & Send 'hi'"
          />
        </div>
        <div class="guide-list">
          <div class="guide-item">
            1. 在 Telegram 新建一个 <strong>私有频道（Private Channel）</strong>，例如命名为「我的私人云盘」。
            <GuideScreenshotTip
              src="./guides/tg-private-channel.svg"
              title="Step 1: New Channel -> Private Channel"
            />
          </div>
          <div class="guide-item">
            2. 点频道顶部标题打开 <strong>Channel Info</strong> → 点右上角 <strong>铅笔编辑 (✎)</strong> → 下拉点 <strong>Administrators</strong> → 点右下角蓝底人物+按钮搜索机器人并点右上角 <strong>蓝色对勾 (✓)</strong> 保存。
            <GuideScreenshotTip
              src="./guides/tg-channel-admin.svg"
              title="5 Steps: Pencil Edit -> Scroll to Administrators -> Blue Person+ -> Search Bot -> Top-Right Checkmark"
            />
          </div>
          <div class="guide-item">
            3. 在该频道内<strong>任意发送一条消息</strong>（如 <code>hello</code>），再点击下方「自动获取频道 Chat ID」。
            <GuideScreenshotTip
              src="./guides/tg-private-channel.svg"
              title="Step 3: Send a message in channel & Auto-Detect Chat ID"
            />
          </div>
        </div>

        <div class="preview-diagram">
          <div class="diagram-title">Telegram Web 操作关键词路径示意</div>
          <div class="path-steps">
            <span class="path-chip">1. New Channel（新建频道）</span>
            <span class="path-arrow">→</span>
            <span class="path-chip">2. Private（私有频道）</span>
            <span class="path-arrow">→</span>
            <span class="path-chip">3. Header &gt; Pencil (✎) &gt; Administrators</span>
            <span class="path-arrow">→</span>
            <span class="path-chip">4. Blue Person+ &gt; Search Bot &gt; Top-Right ✓</span>
            <span class="path-arrow">→</span>
            <span class="path-chip">5. 频道内发 <code>hi</code></span>
          </div>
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
            @click="openExternal('https://web.telegram.org/k/')"
          >
            在 Telegram Web 打开
          </button>
          <span v-if="!botToken.trim()" class="ctl-label hint-warn">请先完成第 2 步填写 Bot Token</span>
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

      <!-- Step 4: Final Test & Enter Drive -->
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
                ? '尚未填写 Bot Token，请先完成第 2 步。'
                : '尚未填写频道 Chat ID，无法测试连接。请返回第 3 步点击「自动获取频道 Chat ID」或手动输入。'
            }}
          </div>
          <div class="h-row">
            <button
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="step = !botToken.trim() ? 2 : 3"
            >
              {{ !botToken.trim() ? '前往第 2 步填写 Token' : '返回第 3 步自动获取 Chat ID' }}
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
  max-width: 780px;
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

.step-bar {
  flex-wrap: wrap;
  margin-bottom: 10px;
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

.guide-list {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 10px;
  color: #0369a1;
}

.guide-item {
  line-height: 1.6;
  margin-bottom: 4px;
}

.guide-item:last-child {
  margin-bottom: 0;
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
  margin-bottom: 10px;
}

.action-row > * {
  margin-bottom: 0;
}

.form-line {
  flex-wrap: wrap;
  margin-bottom: 0;
}

.form-line > * {
  margin-bottom: 10px;
}

.field-label {
  width: 98px;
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

.preview-diagram {
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 10px;
}

.diagram-title {
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 8px;
}

.bubble-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  padding: 4px 8px;
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 11px;
}

.bubble-row:last-child {
  margin-bottom: 0;
}

.bubble-me {
  background: #dcfce7;
  color: #14532d;
}

.bubble-bot {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #1e293b;
}

.bubble-tag {
  font-weight: 700;
  margin-right: 8px;
  flex-shrink: 0;
}

.bubble-text {
  line-height: 1.4;
}

.path-steps {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.path-chip {
  background: #ffffff;
  border: 1px solid #bae6fd;
  color: #0369a1;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11px;
  margin-right: 6px;
  margin-bottom: 6px;
}

.path-arrow {
  color: #64748b;
  margin-right: 6px;
  margin-bottom: 6px;
  font-weight: 700;
}

.nav-row {
  padding-top: 10px;
  border-top: 1px solid #f3f4f6;
}
</style>

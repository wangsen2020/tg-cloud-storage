<script setup lang="ts">
import { ref } from 'vue';
import { APP_VERSION } from '../shared/version';

function makeTag(): string {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

const tag = ref(makeTag());
const copiedKey = ref<string | null>(null);
const activeSection = ref('sec-login');

function botDisplayName(): string {
  return `TGVault_${tag.value}`;
}

function botUsername(): string {
  return `tgvault_${tag.value.toLowerCase()}_bot`;
}

function channelName(): string {
  return `TGVault_Drive_${tag.value}`;
}

function regenerateNames() {
  tag.value = makeTag();
  copiedKey.value = null;
}

async function copyText(key: string, value: string) {
  try {
    await navigator.clipboard.writeText(value);
    copiedKey.value = key;
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null;
    }, 1800);
  } catch {
    copiedKey.value = null;
  }
}

function openExternal(url: string) {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    void chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

function backToOptions() {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('options.html?onboarding=1') });
  } else {
    window.location.href = 'options.html?onboarding=1';
  }
}

function jumpTo(id: string) {
  activeSection.value = id;
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
</script>

<template>
  <div class="guide-shell">
    <header class="guide-header">
      <div class="h-row">
        <div class="brand-logo">TG</div>
        <span class="brand-name">TG Cloud Drive 手动配置完全教程</span>
        <span class="version-pill">v{{ APP_VERSION }}</span>
      </div>

      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          @click="openExternal('https://web.telegram.org/k/')"
        >
          打开 Telegram Web
        </button>
        <button type="button" class="ctl-btn ctl-btn-primary" @click="backToOptions">
          返回网盘配置
        </button>
      </div>
    </header>

    <div class="guide-body">
      <aside class="guide-toc">
        <button
          v-for="item in [
            { id: 'sec-names', label: '0. 专属防重名生成' },
            { id: 'sec-login', label: '1. 登录 Telegram Web' },
            { id: 'sec-bot', label: '2. 创建 Bot 拿 Token' },
            { id: 'sec-channel', label: '3. 新建私有频道' },
            { id: 'sec-admin', label: '4. 添加机器人为管理员' },
            { id: 'sec-faq', label: '5. 常见排错 FAQ' }
          ]"
          :key="item.id"
          type="button"
          class="ctl-btn toc-btn"
          :class="{ 'toc-active': activeSection === item.id }"
          @click="jumpTo(item.id)"
        >
          {{ item.label }}
        </button>
      </aside>

      <main class="guide-main">
        <!-- Section 0: Collision-Free Naming Generator -->
        <section id="sec-names" class="doc-card">
          <div class="card-head">
            <h2 class="sec-title">0. 专属防重名命名生成器（强烈建议使用）</h2>
            <button type="button" class="ctl-btn" @click="regenerateNames">重新随机一组</button>
          </div>
          <p class="sec-desc">
            Telegram 中存在大量名叫「我的私人云盘」或 <code>my_cloud_drive_bot</code> 的公开机器人，极易在搜索管理员时误加别人的机器人。下方为你生成专属且不会重名的命名组合：
          </p>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">机器人显示名</label>
            <input :value="botDisplayName()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('disp', botDisplayName())"
            >
              {{ copiedKey === 'disp' ? '已复制' : '复制' }}
            </button>
          </div>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">机器人用户名</label>
            <input :value="botUsername()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('user', botUsername())"
            >
              {{ copiedKey === 'user' ? '已复制' : '复制' }}
            </button>
          </div>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">私有频道名称</label>
            <input :value="channelName()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('chan', channelName())"
            >
              {{ copiedKey === 'chan' ? '已复制' : '复制' }}
            </button>
          </div>
        </section>

        <!-- Section 1: Login -->
        <section id="sec-login" class="doc-card">
          <h2 class="sec-title">1. 登录 Telegram Web（K 版）</h2>
          <p class="sec-desc">
            请在浏览器打开 <code>https://web.telegram.org/k/</code>，用手机 Telegram 扫码或手机号验证登录。不建议点击网页上的 <code>START BOT</code> 客户端协议按钮（若本机未装桌面客户端会无反应）。
          </p>
          <div class="img-frame">
            <img :src="'./guides/tg-web-login.svg'" alt="Telegram Web Login Screen" class="doc-img" />
          </div>
        </section>

        <!-- Section 2: BotFather -->
        <section id="sec-bot" class="doc-card">
          <div class="card-head">
            <h2 class="sec-title">2. 向 @BotFather 创建机器人并获取 HTTP API Token</h2>
            <button
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="openExternal('https://web.telegram.org/k/#@BotFather')"
            >
              打开 @BotFather
            </button>
          </div>
          <ol class="step-ol">
            <li>进入 <code>@BotFather</code> 对话框，如果下方有 <strong>START</strong> 按钮先点击，然后发送 <code>/newbot</code>。</li>
            <li><strong>第 1 问（Display Name / 显示名）</strong>：回复 <code>{{ botDisplayName() }}</code>。</li>
            <li><strong>第 2 问（Username / 全网唯一用户名）</strong>：回复必须以 <code>bot</code> 结尾的唯一用户名 <code>{{ botUsername() }}</code>。</li>
            <li>看到 <code>Use this token to access the HTTP API:</code> 后，点击并复制下方红框内的 Token，粘贴到插件配置页并点「验证 Token」。</li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/botfather-token.svg'" alt="@BotFather Bot Token Guide" class="doc-img" />
          </div>
        </section>

        <!-- Section 3: Private Channel -->
        <section id="sec-channel" class="doc-card">
          <h2 class="sec-title">3. 新建私有频道（Private Channel）</h2>
          <ol class="step-ol">
            <li>在 Telegram Web 左侧会话列表右下角，点击<strong>蓝色铅笔悬浮按钮</strong> → 选择 <strong>New Channel（新建频道）</strong>。</li>
            <li>频道名称填入 <code>{{ channelName() }}</code>，频道类型务必选择 <strong>Private Channel（私有频道）</strong>，不要选 Public（公开），以保障你的个人文件隐私。</li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/tg-private-channel.svg'" alt="Create Private Channel" class="doc-img" />
          </div>
        </section>

        <!-- Section 4: Admin 5 Steps -->
        <section id="sec-admin" class="doc-card">
          <h2 class="sec-title">4. 将你自己的机器人添加为频道管理员（关键 5 步）</h2>
          <div class="warn-callout">
            <strong>防踩坑提示：</strong>搜索管理员时，必须搜索你刚创建的 <strong>@用户名（如 <code>@{{ botUsername() }}</code>）</strong>，绝对不要搜索频道名称，以免误加他人同名机器人导致 <code>chat not found</code>！
          </div>
          <ol class="step-ol">
            <li>点进刚建好的私有频道，点击顶部频道标题打开 <strong>Channel Info（频道信息）</strong>，再点右上角<strong>铅笔编辑按钮 (✎)</strong>。</li>
            <li>在 <strong>Edit（编辑）</strong> 面板向下滚动，找到并点击绿色星标 <strong>Administrators（管理员）</strong>。</li>
            <li>点击 Administrators 面板右下角<strong>蓝底人物+ 悬浮按钮</strong>。</li>
            <li>在弹出的搜索框输入精确的 <code>@{{ botUsername() }}</code>，点击搜索结果中的你的机器人。</li>
            <li>保持默认权限开关（含发消息/删消息），<strong>务必点击右上角蓝色对勾 ✓ 保存</strong>。最后回到频道随便发一条消息（如 <code>hi</code>），回插件点击「自动获取频道 Chat ID」。</li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/tg-channel-admin.svg'" alt="5 Steps to Add Bot as Admin" class="doc-img" />
          </div>
        </section>

        <!-- Section 5: FAQ -->
        <section id="sec-faq" class="doc-card">
          <h2 class="sec-title">5. 常见排错 FAQ</h2>
          <div class="faq-item">
            <div class="faq-q">Q1：提示「已在 Telegram Web 检测到频道，但机器人尚无访问权限 / chat not found」？</div>
            <div class="faq-a">
              说明你的当前 Token 对应的机器人还不是该频道管理员。常见原因是：1）忘记点管理员权限页面右上角蓝色 ✓ 保存；2）搜索管理员时搜了频道中文名，误加了陌生人的同名机器人。请打开频道管理员列表检查并改加插件第 3 步显示的 <code>@用户名</code>。
            </div>
          </div>
          <div class="faq-item">
            <div class="faq-q">Q2：为什么默认分片是 18 MB？能上传几十 MB 或几百 MB 的视频吗？</div>
            <div class="faq-a">
              Telegram Bot API 官方限制单文件下载上限为 20 MB。插件默认将大于 18 MB 的文件在浏览器本地切分后按序发送至私有频道，在网盘内在线预览或下载时会自动拉取全部片并在本地无损合并导出。
            </div>
          </div>
          <div class="faq-item">
            <div class="faq-q">Q3：我的 Bot Token 和文件安全吗？</div>
            <div class="faq-a">
              完全安全。插件没有后端服务器，所有凭证仅保存在你本机浏览器的 <code>chrome.storage.local</code> 中，文件流与索引直接在你的浏览器与你自己的 Telegram 私有频道之间传输。
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.guide-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #f5f7fa;
}

.guide-header {
  min-height: 50px;
  padding: 10px 10px 0 10px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.guide-header > .h-row {
  flex-wrap: wrap;
}

.guide-header > .h-row > * {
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
  color: #111827;
}

.version-pill {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #eff6ff;
  color: #1d4ed8;
}

.guide-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.guide-toc {
  width: 210px;
  flex-shrink: 0;
  background: #ffffff;
  border-right: 1px solid #e5e7eb;
  padding: 10px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.toc-btn {
  width: 100%;
  justify-content: flex-start;
  margin-bottom: 10px;
  border-color: transparent;
  background: transparent;
}

.toc-btn:last-child {
  margin-bottom: 0;
}

.toc-btn:hover {
  background: #f3f4f6;
  border-color: transparent;
}

.toc-active {
  background: #e0f2fe !important;
  color: #0284c7 !important;
  font-weight: 600;
}

.guide-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
}

.doc-card {
  max-width: 900px;
  margin: 0 auto 10px auto;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
}

.doc-card:last-child {
  margin-bottom: 0;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.sec-title {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
  margin: 0 10px 6px 0;
}

.sec-desc {
  color: #334155;
  line-height: 1.6;
  margin: 0 0 10px 0;
}

.name-row {
  margin-bottom: 10px;
}

.name-row:last-child {
  margin-bottom: 0;
}

.name-lbl {
  width: 96px;
}

.name-inp {
  flex: 1;
  min-width: 160px;
  font-family: Consolas, monospace;
}

.step-ol {
  margin: 0 0 10px 0;
  padding-left: 20px;
  color: #334155;
  line-height: 1.7;
}

.step-ol li {
  margin-bottom: 4px;
}

.warn-callout {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 6px;
  padding: 8px 10px;
  color: #92400e;
  margin-bottom: 10px;
  line-height: 1.5;
}

.img-frame {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px;
  background: #f8fafc;
}

.doc-img {
  display: block;
  width: 100%;
  max-width: 820px;
  margin: 0 auto;
  height: auto;
  border-radius: 6px;
}

.faq-item {
  padding: 8px 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  margin-bottom: 10px;
}

.faq-item:last-child {
  margin-bottom: 0;
}

.faq-q {
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 4px;
}

.faq-a {
  color: #475569;
  line-height: 1.6;
}
</style>

<script setup lang="ts">
import { uiMessages } from '../shared/i18n/messages/ui';
import { guideText as t } from '../shared/i18n/guide';
import { RichMessage } from '../shared/i18n/RichMessage';
import { ref } from 'vue';
import { APP_VERSION } from '../shared/version';

function makeTag(): string {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

const tag = ref(makeTag());
const copiedKey = ref<string | null>(null);
const activeSection = ref('sec-names');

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
        <span class="brand-name">{{ t.title }}</span>
        <span class="version-pill">v{{ APP_VERSION }}</span>
      </div>

      <div class="h-row">
        <button
          type="button"
          class="ctl-btn"
          @click="openExternal('https://web.telegram.org/k/')"
        >
          {{ t.openTelegram }}
        </button>
        <button type="button" class="ctl-btn ctl-btn-primary" @click="backToOptions">
          {{ t.back }}
        </button>
      </div>
    </header>

    <div class="guide-body">
      <aside class="guide-toc">
        <button
          v-for="item in [
            { id: 'sec-names', label: t.names },
            { id: 'sec-login', label: t.login },
            { id: 'sec-bot', label: t.bot },
            { id: 'sec-channel', label: t.channel },
            { id: 'sec-admin', label: t.admin },
            { id: 'sec-faq', label: t.faq }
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
            <h2 class="sec-title">{{ t.nameHeading }}</h2>
            <button type="button" class="ctl-btn" @click="regenerateNames">{{ t.regenerate }}</button>
          </div>
          <p class="sec-desc">
            <RichMessage :text="t.distinctNamesHelp" />
          </p>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">{{ t.displayName }}</label>
            <input :aria-label="t.displayName" :value="botDisplayName()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('disp', botDisplayName())"
            >
              {{ copiedKey === 'disp' ? t.copied : t.copy }}
            </button>
          </div>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">{{ t.username }}</label>
            <input :aria-label="t.username" :value="botUsername()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('user', botUsername())"
            >
              {{ copiedKey === 'user' ? t.copied : t.copy }}
            </button>
          </div>

          <div class="h-row name-row">
            <label class="ctl-label name-lbl">{{ t.channelName }}</label>
            <input :aria-label="t.channelName" :value="channelName()" readonly type="text" class="ctl-input name-inp" />
            <button
              type="button"
              class="ctl-btn"
              @click="copyText('chan', channelName())"
            >
              {{ copiedKey === 'chan' ? t.copied : t.copy }}
            </button>
          </div>
        </section>

        <!-- Section 1: Login -->
        <section id="sec-login" class="doc-card">
          <h2 class="sec-title">{{ t.loginHeading }}</h2>
          <p class="sec-desc">
            <RichMessage :text="t.signInHelp" />
          </p>
          <div class="img-frame">
            <img :src="'./guides/tg-web-login.svg'" :alt="uiMessages.page.login" class="doc-img" />
          </div>
        </section>

        <!-- Section 2: BotFather -->
        <section id="sec-bot" class="doc-card">
          <div class="card-head">
            <h2 class="sec-title">{{ t.botHeading }}</h2>
            <button
              type="button"
              class="ctl-btn ctl-btn-primary"
              @click="openExternal('https://web.telegram.org/k/#@BotFather')"
            >
              {{ t.openBot }}
            </button>
          </div>
          <ol class="step-ol">
            <li><RichMessage :text="t.startBotHelp" /></li>
            <li><RichMessage :text="t.displayNameHelp" :values="{ botDisplayName: botDisplayName() }" /></li>
            <li><RichMessage :text="t.usernameHelp" :values="{ botUsername: botUsername() }" /></li>
            <li><RichMessage :text="t.tokenHelp" /></li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/botfather-token.svg'" :alt="uiMessages.page.bot" class="doc-img" />
          </div>
        </section>

        <!-- Section 3: Private Channel -->
        <section id="sec-channel" class="doc-card">
          <h2 class="sec-title">{{ t.channelHeading }}</h2>
          <ol class="step-ol">
            <li><RichMessage :text="t.newChannelHelp" /></li>
            <li><RichMessage :text="t.privateChannelHelp" :values="{ channelName: channelName() }" /></li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/tg-private-channel.svg'" :alt="uiMessages.page.channel" class="doc-img" />
          </div>
        </section>

        <!-- Section 4: Admin 5 Steps -->
        <section id="sec-admin" class="doc-card">
          <h2 class="sec-title">{{ t.adminHeading }}</h2>
          <div class="warn-callout">
            <RichMessage :text="t.searchByHandleHelp" :values="{ botUsername: botUsername() }" />
          </div>
          <ol class="step-ol">
            <li><RichMessage :text="t.editChannelHelp" /></li>
            <li><RichMessage :text="t.administratorsHelp" /></li>
            <li><RichMessage :text="t.addAdminHelp" /></li>
            <li><RichMessage :text="t.selectBotHelp" :values="{ botUsername: botUsername() }" /></li>
            <li><RichMessage :text="t.savePermissionsHelp" /></li>
          </ol>
          <div class="img-frame">
            <img :src="'./guides/tg-channel-admin.svg'" :alt="uiMessages.page.admin" class="doc-img" />
          </div>
        </section>

        <!-- Section 5: FAQ -->
        <section id="sec-faq" class="doc-card">
          <h2 class="sec-title">{{ t.faq }}</h2>
          <div class="faq-item">
            <div class="faq-q">{{ t.accessQuestion }}</div>
            <div class="faq-a">
              <RichMessage :text="t.checkAdminHelp" />
            </div>
          </div>
          <div class="faq-item">
            <div class="faq-q">{{ t.sizeQuestion }}</div>
            <div class="faq-a">
              {{ t.sizeAnswer }}
            </div>
          </div>
          <div class="faq-item">
            <div class="faq-q">{{ t.privacyQuestion }}</div>
            <div class="faq-a">
              <RichMessage :text="t.privacyHelp" />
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
  width: 134px;
  white-space: normal;
  height: auto;
}

.name-inp {
  flex: 1;
  min-width: 0;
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
@media (max-width: 680px) {
  .guide-body { flex-direction: column; }
  .guide-toc {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 5px;
    border-right: 0;
    border-bottom: 1px solid #e5e7eb;
    max-height: 30vh;
  }
  .toc-btn {
    padding: 5px;
    margin-bottom: 0;
    height: auto;
    line-height: 1.4;
    white-space: normal;
    text-align: left;
  }
  .guide-main { min-height: 0; overflow-wrap: anywhere; }
  .name-row { flex-wrap: wrap; }
  .name-lbl { width: 100%; margin: 0 0 5px; height: auto; }
}
</style>

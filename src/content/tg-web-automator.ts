export interface AutoSetupPayload {
  mode: 'full' | 'channel_only';
  botDisplayName: string;
  botUsername: string;
  channelName: string;
  existingBotUsername?: string;
}

export interface AutoSetupResult {
  botToken?: string;
  botUsername: string;
  channelName: string;
  chatCandidates: string[];
}

export function extractBotTokenFromText(text: string): string | null {
  const match = /\b(\d{6,}:[A-Za-z0-9_-]{30,})\b/.exec(text);
  return match ? match[1] : null;
}

export function parseChannelCandidatesFromHash(rawHash: string): string[] {
  const hash = rawHash.replace(/^#/, '').trim();
  if (!hash) return [];
  const candidates = new Set<string>();
  const negNum = /^-(\d+)$/.exec(hash);
  if (negNum) {
    const digits = negNum[1];
    if (digits.startsWith('100') && digits.length > 10) {
      candidates.add(`-${digits}`);
    } else {
      candidates.add(`-100${digits}`);
      candidates.add(`-${digits}`);
    }
  }
  return Array.from(candidates);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitFor<T>(
  fn: () => T | null | undefined | false,
  timeoutMs: number,
  errorMsg: string
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = fn();
    if (val) return val;
    await sleep(80);
  }
  throw new Error(errorMsg);
}

function triggerChatClick(el: HTMLElement): void {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  el.dispatchEvent(
    new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 0,
      buttons: 1,
      clientX: cx,
      clientY: cy
    })
  );
  el.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 0,
      buttons: 0,
      clientX: cx,
      clientY: cy
    })
  );
  el.click();
}

function isVisible(el: Element | null | undefined): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
}

function setInputText(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  el.focus();
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function setContentEditableText(el: HTMLElement, value: string): void {
  el.focus();
  let inserted = false;
  if (typeof document.execCommand === 'function') {
    try {
      document.execCommand('selectAll', false);
      inserted = document.execCommand('insertText', false, value);
    } catch {
      inserted = false;
    }
  }
  const normalizedCurrent = (el.textContent || '').trim();
  if (!inserted || normalizedCurrent !== value.trim()) {
    el.textContent = value;
    el.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: value
      })
    );
  }
}

async function sendChatMessage(text: string): Promise<void> {
  await dismissPopupOrDiscardModal();
  const input = await waitFor(
    () => {
      const el =
        (document.querySelector('#column-center .input-message-input') as HTMLElement | null) ||
        (document.querySelector('.input-message-input') as HTMLElement | null);
      return isVisible(el) ? el : null;
    },
    6000,
    '未找到 Telegram 聊天输入框'
  );
  setContentEditableText(input, text);
  await sleep(160);

  let readySendBtn: HTMLElement | null = null;
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    const candidate =
      (document.querySelector('#column-center button.btn-send:not(.record)') as HTMLElement | null) ||
      (document.querySelector('button.btn-send:not(.record)') as HTMLElement | null);
    if (isVisible(candidate)) {
      readySendBtn = candidate;
      break;
    }
    await sleep(100);
  }

  if (readySendBtn) {
    readySendBtn.click();
  } else {
    input.focus();
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true
      })
    );
  }
}

function updateHud(title: string, detail: string, kind: 'running' | 'done' | 'error'): void {
  let hud = document.getElementById('tg-vault-auto-hud');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'tg-vault-auto-hud';
    Object.assign(hud.style, {
      position: 'fixed',
      bottom: '12px',
      left: '12px',
      zIndex: '999999',
      width: '320px',
      maxWidth: 'calc(100vw - 24px)',
      background: '#ffffff',
      border: '1px solid #cbd5e1',
      borderRadius: '10px',
      boxShadow: '0 14px 32px rgba(15,23,42,0.2)',
      padding: '10px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: '12px',
      color: '#0f172a'
    });
    document.body.appendChild(hud);
  }
  const badgeColor = kind === 'done' ? '#10b981' : kind === 'error' ? '#e11d48' : '#06a7ff';
  hud.innerHTML = '';

  const head = document.createElement('div');
  Object.assign(head.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '6px',
    fontWeight: '700'
  });
  const titleSpan = document.createElement('span');
  titleSpan.textContent = title;
  titleSpan.style.color = badgeColor;

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '关闭';
  Object.assign(closeBtn.style, {
    height: '24px',
    padding: '0 8px',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    background: '#ffffff',
    fontSize: '11px',
    cursor: 'pointer'
  });
  closeBtn.onclick = () => hud?.remove();

  head.appendChild(titleSpan);
  head.appendChild(closeBtn);

  const body = document.createElement('div');
  body.textContent = detail;
  body.style.lineHeight = '1.5';
  body.style.color = '#334155';

  hud.appendChild(head);
  hud.appendChild(body);

  if (kind === 'done') {
    setTimeout(() => hud?.remove(), 3500);
  }
}

async function dismissPopupOrDiscardModal(): Promise<void> {
  for (let i = 0; i < 3; i += 1) {
    const activePopup = document.querySelector('.popup.active') as HTMLElement | null;
    if (!isVisible(activePopup)) break;
    const discardBtn = Array.from(activePopup.querySelectorAll('button')).find(
      (b) => isVisible(b) && /放弃|discard|取消|cancel/i.test((b.textContent || '').trim())
    ) as HTMLElement | undefined;
    if (discardBtn) {
      discardBtn.click();
      await sleep(120);
      continue;
    }
    const closeBtn = activePopup.querySelector('.popup-close') as HTMLElement | null;
    if (isVisible(closeBtn)) {
      closeBtn.click();
      await sleep(120);
      continue;
    }
    break;
  }
}

export async function resetToCleanChatListView(): Promise<void> {
  await dismissPopupOrDiscardModal();

  // Close open right-side inspection/edit panels if any
  for (let i = 0; i < 4; i += 1) {
    const rightClose = Array.from(
      document.querySelectorAll(
        '#column-right .tab.active .sidebar-close-button, #column-right .sidebar-close-button'
      )
    ).find((el) => isVisible(el)) as HTMLElement | undefined;
    if (!rightClose) break;
    rightClose.click();
    await sleep(140);
    await dismissPopupOrDiscardModal();
  }

  // Exit left sub-panels (e.g. Add Subscribers / New Channel) back to main chat list
  for (let i = 0; i < 4; i += 1) {
    if (isVisible(document.querySelector('button.btn-new-menu'))) break;
    const leftClose = Array.from(
      document.querySelectorAll(
        '#column-left .tab.active .sidebar-close-button, #column-left .sidebar-close-button'
      )
    ).find((el) => isVisible(el)) as HTMLElement | undefined;
    if (!leftClose) break;
    leftClose.click();
    await sleep(150);
  }
}

function isBotFatherHeaderOpen(): boolean {
  const titleEls = Array.from(
    document.querySelectorAll(
      '#column-center .topbar .peer-title, #column-center .topbar .user-title'
    )
  );
  const titleMatched = titleEls.some(
    (el) => isVisible(el) && /botfather/i.test((el.textContent || '').trim())
  );
  if (!titleMatched) return false;
  const hasInput = isVisible(document.querySelector('#column-center .input-message-input'));
  const hasStart = Array.from(document.querySelectorAll('#column-center button')).some(
    (b) => isVisible(b) && /^start$/i.test((b.textContent || '').trim())
  );
  return hasInput || hasStart;
}

export async function openBotFatherChat(): Promise<void> {
  await resetToCleanChatListView();
  if (isBotFatherHeaderOpen()) return;

  // 1. Direct mousedown/click in visible left chat list
  const directRow = document.querySelector(
    '#column-left .chatlist-chat[data-peer-id="93372553"]'
  ) as HTMLElement | null;
  if (isVisible(directRow)) {
    triggerChatClick(directRow);
    await sleep(220);
    if (isBotFatherHeaderOpen()) return;
  }

  // 2. Search @BotFather in main left sidebar search bar
  const searchInput = document.querySelector(
    '#column-left .input-search.old-style input.input-search-input, #column-left .sidebar-header input.input-search-input'
  ) as HTMLInputElement | null;
  if (isVisible(searchInput)) {
    setInputText(searchInput, '@BotFather');
    try {
      const resultRow = await waitFor(
        () => {
          const byId = document.querySelector(
            '#column-left .chatlist-chat[data-peer-id="93372553"]'
          ) as HTMLElement | null;
          if (isVisible(byId)) return byId;
          return Array.from(document.querySelectorAll('#column-left .chatlist-chat')).find(
            (el) => isVisible(el) && /\bbotfather\b/i.test(el.textContent || '')
          ) as HTMLElement | undefined;
        },
        3000,
        '搜索 @BotFather 无结果'
      );
      triggerChatClick(resultRow);
      await sleep(220);
      setInputText(searchInput, '');
      searchInput.blur();
    } catch {
      setInputText(searchInput, '');
    }
  }

  // 3. Fallback to BotFather peer ID hash
  if (!isBotFatherHeaderOpen()) {
    window.location.hash = '#93372553';
  }

  await waitFor(
    () => isBotFatherHeaderOpen(),
    8000,
    '打开 @BotFather 对话超时，请确认已登录 Telegram Web K'
  );
}

async function createBotViaBotFather(
  displayName: string,
  username: string
): Promise<{ botToken: string; botUsername: string }> {
  updateHud('自动配置 [1/4]', '正在打开 @BotFather 对话...', 'running');
  await openBotFatherChat();
  await sleep(450);

  // Click START if BotFather conversation is brand new
  const startBtn = Array.from(document.querySelectorAll('button')).find(
    (b) => isVisible(b) && /^start$/i.test((b.textContent || '').trim())
  );
  if (startBtn) {
    startBtn.click();
    await sleep(700);
  }

  const countIncoming = () => document.querySelectorAll('.bubble.is-in').length;
  const readLastIncoming = () => {
    const list = document.querySelectorAll('.bubble.is-in');
    return list.length ? list[list.length - 1].textContent || '' : '';
  };

  let before = countIncoming();
  await sendChatMessage('/newbot');
  await waitFor(
    () => countIncoming() > before && /choose a name|alright/i.test(readLastIncoming()),
    8000,
    '等待 @BotFather 询问机器人显示名称超时'
  );

  updateHud('自动配置 [2/4]', `正在创建机器人 ${displayName} (${username})...`, 'running');
  before = countIncoming();
  await sendChatMessage(displayName);
  await waitFor(
    () => countIncoming() > before && /choose a username/i.test(readLastIncoming()),
    8000,
    '等待 @BotFather 询问机器人用户名超时'
  );

  let activeUsername = username;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    before = countIncoming();
    await sendChatMessage(activeUsername);
    const reply = await waitFor(
      () => {
        if (countIncoming() <= before) return null;
        const text = readLastIncoming();
        if (extractBotTokenFromText(text) || /sorry|already taken|invalid/i.test(text)) {
          return text;
        }
        return null;
      },
      9000,
      '等待 @BotFather 返回 Bot Token 超时'
    );

    const token = extractBotTokenFromText(reply);
    if (token) {
      return {
        botToken: token,
        botUsername: activeUsername.startsWith('@') ? activeUsername : `@${activeUsername}`
      };
    }
    // Username collision fallback
    activeUsername = `tgvault_${Math.random().toString(36).slice(2, 8)}_bot`;
  }

  throw new Error('@BotFather 连续多次提示用户名无效或已被占用，请改用独立教程手动创建');
}

async function createPrivateChannelAndPromoteBot(
  channelName: string,
  botUsername: string
): Promise<string[]> {
  updateHud('自动配置 [3/4]', `正在创建私有频道 ${channelName}...`, 'running');
  await resetToCleanChatListView();

  const fab = await waitFor(
    () => {
      const el = document.querySelector('button.btn-new-menu') as HTMLElement | null;
      return isVisible(el) ? el : null;
    },
    6000,
    '未找到 Telegram Web 左下角新建按钮（请切换至 https://web.telegram.org/k/）'
  );
  if (fab.getAttribute('aria-expanded') !== 'true') {
    fab.click();
    await sleep(500);
    if (fab.getAttribute('aria-expanded') !== 'true') {
      fab.click();
    }
  }

  const newChannelItem = await waitFor(
    () => {
      const scoped = Array.from(
        document.querySelectorAll('.btn-menu.active .btn-menu-item, .btn-menu-item')
      );
      return scoped.find(
        (el) => isVisible(el) && /new channel|新建频道/i.test(el.textContent || '')
      ) as HTMLElement | undefined;
    },
    4000,
    '未找到“新建频道 (New Channel)”菜单项'
  );
  newChannelItem.click();
  await sleep(220);

  // Fill channel name in left sidebar (never pick the global search bar)
  const nameInput = await waitFor(
    () =>
      Array.from(
        document.querySelectorAll(
          '#column-left input:not(.input-search-input), #column-left .input-field-input:not(.input-search-input)'
        )
      ).find((el) => isVisible(el)) as HTMLInputElement | HTMLElement | undefined,
    5000,
    '未找到频道名称输入框'
  );
  if (nameInput instanceof HTMLInputElement || nameInput instanceof HTMLTextAreaElement) {
    setInputText(nameInput, channelName);
  } else {
    setContentEditableText(nameInput, channelName);
  }
  await sleep(140);

  const prevHash = window.location.hash;

  // Click confirm arrow button(s) up to 3 steps (Name -> Private/Public or Members -> Channel)
  for (let step = 0; step < 3; step += 1) {
    const privateOpt = Array.from(document.querySelectorAll('#column-left .row')).find(
      (el) => isVisible(el) && /private|私有/i.test(el.textContent || '')
    ) as HTMLElement | undefined;
    if (privateOpt) {
      privateOpt.click();
      await sleep(120);
    }

    const nextBtn = Array.from(
      document.querySelectorAll('#column-left button.btn-circle.btn-corner')
    ).find((el) => isVisible(el) && !el.classList.contains('btn-new-menu')) as HTMLElement | undefined;

    if (nextBtn) {
      nextBtn.click();
      await sleep(250);
    }

    if (window.location.hash !== prevHash && /^#-\d+$/.test(window.location.hash)) {
      break;
    }
  }

  await waitFor(
    () => /^#-\d+$/.test(window.location.hash) && window.location.hash !== prevHash,
    8000,
    '未能自动进入新建的私有频道'
  );
  await sleep(200);

  // Skip the post-creation "Add Subscribers" left panel step if still visible
  const skipSubscribersBtn = Array.from(
    document.querySelectorAll('#column-left button.btn-circle.btn-corner')
  ).find((el) => isVisible(el) && !el.classList.contains('btn-new-menu')) as HTMLElement | undefined;
  if (skipSubscribersBtn) {
    skipSubscribersBtn.click();
    await sleep(180);
  }

  updateHud('自动配置 [4/4]', `正在将 ${botUsername} 添加为频道管理员...`, 'running');

  // Open Channel Info
  const chatInfo = await waitFor(
    () => {
      const el = document.querySelector('#column-center .topbar .chat-info') as HTMLElement | null;
      return isVisible(el) ? el : null;
    },
    5000,
    '未找到顶部频道标题栏'
  );
  chatInfo.click();
  await sleep(220);

  // Click top-right Edit pencil in Channel Info
  const editBtn = await waitFor(
    () =>
      Array.from(
        document.querySelectorAll(
          '#column-right .tab.active .sidebar-header button.btn-icon, #column-right .sidebar-header button.btn-icon'
        )
      ).find(
        (el) =>
          isVisible(el) &&
          !el.classList.contains('sidebar-close-button') &&
          !el.classList.contains('btn-menu-toggle')
      ) as HTMLElement | undefined,
    5000,
    '未找到频道信息右上角编辑铅笔按钮'
  );
  editBtn.click();
  await sleep(220);

  // Scroll active visible container & click Administrators
  const adminRow = await waitFor(
    () => {
      const scrollers = Array.from(
        document.querySelectorAll('#column-right .tab.active .scrollable, #column-right .scrollable')
      );
      for (const scroller of scrollers) {
        if (isVisible(scroller)) {
          scroller.scrollTop = scroller.scrollHeight / 2;
        }
      }
      return Array.from(
        document.querySelectorAll('#column-right .tab.active .row, #column-right .row')
      ).find(
        (el) => isVisible(el) && /administrators|管理员/i.test(el.textContent || '')
      ) as HTMLElement | undefined;
    },
    5000,
    '未找到频道编辑面板中的 Administrators 入口'
  );
  adminRow.click();
  await sleep(220);

  // Click Add Admin blue Person+ FAB
  const addAdminFab = await waitFor(
    () =>
      Array.from(
        document.querySelectorAll(
          '#column-right .tab.active button.btn-circle.btn-corner, #column-right button.btn-circle.btn-corner'
        )
      ).find((el) => isVisible(el)) as HTMLElement | undefined,
    5000,
    '未找到 Administrators 右下角添加管理员按钮'
  );
  addAdminFab.click();
  await sleep(250);

  // Search exact @botUsername in Administrators modal (with retry click if popup took longer to open)
  const popupWaitStarted = Date.now();
  let retriedAddAdminClick = false;
  const searchInput = await waitFor(
    () => {
      if (!retriedAddAdminClick && Date.now() - popupWaitStarted > 1500 && !document.querySelector('.popup.active')) {
        retriedAddAdminClick = true;
        if (isVisible(addAdminFab)) {
          addAdminFab.click();
        }
      }
      return Array.from(
        document.querySelectorAll(
          '.popup.active input.selector-search-input, .popup input.input-search-input, .popup input:not([type="checkbox"]):not([type="radio"])'
        )
      ).find((el) => isVisible(el)) as HTMLInputElement | undefined;
    },
    10000,
    '未找到管理员搜索框'
  );
  const queryText = botUsername.startsWith('@') ? botUsername : `@${botUsername}`;
  setInputText(searchInput, queryText);
  await sleep(500);

  const botMatch = await waitFor(
    () => {
      const targetHandle = queryText.replace(/^@/, '').toLowerCase();
      const rows = Array.from(
        document.querySelectorAll('.popup.active .chatlist-chat, .popup .chatlist-chat, .popup .row')
      );
      return rows.find((el) => {
        if (!isVisible(el)) return false;
        const txt = (el.textContent || '').trim().toLowerCase();
        if (
          !txt ||
          txt.includes('与您自己的对话') ||
          txt === 'saved messages' ||
          txt.includes('已销号') ||
          txt.includes('deleted account')
        ) {
          return false;
        }
        return txt.includes(targetHandle) || txt.includes('bot') || txt.includes('机器人');
      }) as HTMLElement | undefined;
    },
    7000,
    `未在搜索结果中找到机器人 ${queryText}`
  );
  botMatch.click();
  await sleep(250);

  // Click top-right checkmark in Admin Rights
  const confirmAdminBtn = await waitFor(
    () => {
      const primaryBtn = Array.from(
        document.querySelectorAll('#column-right button.btn-icon.primary')
      ).find((el) => isVisible(el)) as HTMLElement | undefined;
      if (primaryBtn) return primaryBtn;

      return Array.from(
        document.querySelectorAll(
          '#column-right .tab.active .sidebar-header button.btn-icon, #column-right .sidebar-header button.btn-icon, .popup .popup-header button.btn-icon'
        )
      ).find(
        (el) =>
          isVisible(el) &&
          !el.classList.contains('sidebar-close-button') &&
          !el.classList.contains('popup-close') &&
          !el.classList.contains('btn-menu-toggle')
      ) as HTMLElement | undefined;
    },
    5000,
    '未找到管理员权限页面右上角蓝色确认对勾 ✓'
  );
  confirmAdminBtn.click();
  await sleep(250);

  // Send initial message to trigger update & capture channel ID
  await sendChatMessage(`TGVault initialized (${channelName})`);
  await sleep(200);

  return parseChannelCandidatesFromHash(window.location.hash);
}

export async function runTelegramWebAutoSetup(payload: AutoSetupPayload): Promise<AutoSetupResult> {
  if (!window.location.hostname.endsWith('web.telegram.org')) {
    throw new Error('请在 Telegram Web 页面运行自动配置');
  }
  if (!window.location.pathname.startsWith('/k')) {
    throw new Error('自动配置当前仅支持 Telegram Web K 版（https://web.telegram.org/k/）');
  }

  try {
    let botToken: string | undefined;
    let botUsername = payload.existingBotUsername?.trim() || payload.botUsername;

    if (payload.mode === 'full') {
      const created = await createBotViaBotFather(payload.botDisplayName, payload.botUsername);
      botToken = created.botToken;
      botUsername = created.botUsername;
    }

    const chatCandidates = await createPrivateChannelAndPromoteBot(payload.channelName, botUsername);
    updateHud('自动配置完成', `已将 ${botUsername} 绑定到私有频道 ${payload.channelName}`, 'done');
    return {
      botToken,
      botUsername,
      channelName: payload.channelName,
      chatCandidates
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '自动配置失败';
    updateHud('自动配置暂停', `${msg}（可前往独立手动教程页按步骤完成）`, 'error');
    throw err;
  }
}

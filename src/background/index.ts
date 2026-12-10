import { isTelegramVideoStream, readTelegramMedia, telegramMediaLimit } from '../shared/telegram-page-media';
import { connectDrive } from './drive';
import { runUpload, stageUpload } from '../storage/uploads';
import {
  extractFilenameFromUrl,
  inferCategory,
  type CloudFileRecord,
  type SniffedResource,
  type TransferTask
} from '../shared/types';
import type {
  AutoSetupPayload,
  AutoSetupResult,
  RuntimeRequest,
  RuntimeResponse,
  SniffResourcesResult,
  TgWebLoginStatus,
  UploadResourcePayload
} from '../shared/messages';
import { getConfig } from '../storage/config';
import { TelegramBotAdapter } from '../storage/adapters/telegram';

const MAX_CAPTURED_PER_TAB = 200;
const networkCache = new Map<number, Map<string, SniffedResource>>();

function getHeaderValue(
  headers: chrome.webRequest.HttpHeader[] | undefined,
  name: string
): string | null {
  if (!headers) return null;
  const target = name.toLowerCase();
  const found = headers.find((h) => h.name.toLowerCase() === target);
  return found?.value ?? null;
}

function isTrackableContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const mime = contentType.split(';')[0].trim().toLowerCase();
  if (mime.startsWith('image/') || mime.startsWith('video/') || mime.startsWith('audio/')) {
    return true;
  }
  return (
    mime === 'application/pdf' ||
    mime === 'application/zip' ||
    mime === 'application/x-rar-compressed' ||
    mime === 'application/epub+zip' ||
    mime === 'application/msword' ||
    mime.startsWith('application/vnd.openxmlformats-officedocument.') ||
    mime === 'application/vnd.ms-excel' ||
    mime === 'application/vnd.ms-powerpoint'
  );
}

function makeResourceId(url: string): string {
  let h = 2166136261;
  for (let i = 0; i < url.length; i += 1) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `net_${(h >>> 0).toString(36)}`;
}

function recordNetworkResource(details: chrome.webRequest.WebResponseHeadersDetails): void {
  if (details.tabId < 0) return;
  if (!details.url.startsWith('http://') && !details.url.startsWith('https://')) return;
  if (details.statusCode < 200 || details.statusCode >= 400) return;

  const contentType = getHeaderValue(details.responseHeaders, 'content-type');
  if (!isTrackableContentType(contentType)) return;

  const contentLengthRaw = getHeaderValue(details.responseHeaders, 'content-length');
  const size = contentLengthRaw ? Number(contentLengthRaw) : undefined;
  if (size !== undefined && size > 0 && size < 1024 && contentType?.startsWith('image/')) {
    // skip tiny 1KB tracking beacons
    return;
  }

  const disposition = getHeaderValue(details.responseHeaders, 'content-disposition');
  const mimeType = contentType!.split(';')[0].trim().toLowerCase();
  const filename = extractFilenameFromUrl(details.url, disposition, mimeType);
  const category = inferCategory(filename, mimeType);

  let tabMap = networkCache.get(details.tabId);
  if (!tabMap) {
    tabMap = new Map();
    networkCache.set(details.tabId, tabMap);
  }
  if (tabMap.size >= MAX_CAPTURED_PER_TAB) {
    const oldestKey = tabMap.keys().next().value;
    if (oldestKey) tabMap.delete(oldestKey);
  }

  tabMap.set(details.url, {
    id: makeResourceId(details.url),
    url: details.url,
    filename,
    category,
    mimeType,
    size: Number.isFinite(size) ? size : undefined,
    source: 'network'
  });
}

function setupContextMenus(): void {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'tg-save-image',
      title: '保存图片到 TG 云盘',
      contexts: ['image']
    });
    chrome.contextMenus.create({
      id: 'tg-save-video',
      title: '保存视频到 TG 云盘',
      contexts: ['video']
    });
    chrome.contextMenus.create({
      id: 'tg-save-link',
      title: '保存文档/链接到 TG 云盘',
      contexts: ['link']
    });
  });
}

function broadcastTask(task: TransferTask): void {
  try {
    chrome.runtime.sendMessage({ type: 'TRANSFER_TASK_UPDATE', task }).catch(() => {});
  } catch {
    // ignore when no UI page is open
  }
}

function showNotification(title: string, message: string): void {
  if (!chrome.notifications) return;
  try {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title,
      message
    });
  } catch {
    // ignore notification errors
  }
}

async function uploadUrlToTelegram(payload: UploadResourcePayload, sender?: chrome.runtime.MessageSender): Promise<CloudFileRecord> {
  const config = await getConfig();
  if (!config.botToken || !config.chatId) {
    throw new Error('尚未配置 Telegram Bot Token 或 Chat ID，请先在设置中完成配置');
  }

  const taskId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const initialName = payload.filename || extractFilenameFromUrl(payload.url, null, payload.mimeType);

  broadcastTask({
    id: taskId,
    kind: 'upload',
    name: initialName,
    progress: 5,
    status: 'running',
    detail: '正在拉取网页资源',
    updatedAt: Date.now()
  });

  try {
    let blob: Blob;
    let disposition: string | null = null;
    const senderOrigin = sender?.url && new URL(sender.url).origin;
    let encoded = payload.inlineMedia;
    let mediaType = payload.mimeType || '';
    if (payload.telegramStream) {
      if (senderOrigin !== 'https://web.telegram.org' || sender?.tab?.id === undefined ||
          !isTelegramVideoStream(new URL(payload.url))) throw new Error('Telegram 播放地址无效');
      const [execution] = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] },
        world: 'MAIN',
        func: readTelegramMedia,
        args: [payload.url, true, telegramMediaLimit, true]
      });
      const media = execution?.result;
      if (!media) throw new Error('无法读取 Telegram 页面，请刷新后重试');
      if (!media.ok) throw new Error(media.error);
      encoded = media.data;
      mediaType = media.mimeType;
    }
    if (encoded) {
      const source = new URL(payload.url);
      const validSource = payload.telegramStream ? isTelegramVideoStream(source) :
        source.protocol === 'blob:' && source.origin === 'https://web.telegram.org';
      if (senderOrigin !== 'https://web.telegram.org' || !validSource ||
          !/^(video\/(mp4|webm|quicktime)|image\/(jpeg|png|webp|gif))$/.test(mediaType) ||
          encoded.length > Math.ceil(telegramMediaLimit / 3) * 4) {
        throw new Error('Telegram 媒体来源或格式无效');
      }
      const decoded = atob(encoded);
      if (decoded.length > telegramMediaLimit) throw new Error('媒体文件过大');
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
      blob = new Blob([bytes], { type: mediaType });
    } else {
      const response = await fetch(payload.url);
      if (!response.ok) throw new Error(`拉取资源失败 (${response.status})`);
      if (payload.expectedDocument && /^(text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get('content-type') || '')) {
        throw new Error('链接打开的是网页，请使用可直接下载的文档链接');
      }
      disposition = response.headers.get('content-disposition');
      blob = await response.blob();
    }
    const contentType = blob.type.split(';')[0].trim() || payload.mimeType || 'application/octet-stream';
    const ext = contentType.split('/')[1];
    const filename = payload.filename || (encoded
      ? `telegram-${contentType.startsWith('video/') ? 'video' : 'photo'}-${new Date().toISOString().replace(/[:.]/g, '-')}.${ext === 'jpeg' ? 'jpg' : ext === 'quicktime' ? 'mov' : ext}`
      : extractFilenameFromUrl(payload.url, disposition, contentType));

    await stageUpload({id:taskId,name:filename,mime:contentType,folderId:payload.folderId ?? config.defaultFolderId,
      sourceUrl:encoded ? sender?.url : payload.url,pageTitle:payload.pageTitle},blob);
    const saved=await runUpload(taskId,(progress,detail)=>broadcastTask({id:taskId,kind:'upload',name:filename,progress,detail,status:'running',updatedAt:Date.now()}));
    const chunks=saved.chunks;
    broadcastTask({
      id: taskId,
      kind: 'upload',
      name: filename,
      progress: 100,
      status: 'done',
      detail: `已分 ${chunks.length} 片上传至 Telegram`,
      updatedAt: Date.now()
    });
    showNotification('TG 云盘上传成功', `${filename} 已存入 Telegram 私有频道`);
    return saved;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '上传失败';
    broadcastTask({
      id: taskId,
      kind: 'upload',
      name: initialName,
      progress: 0,
      status: 'error',
      error: errorMsg,
      updatedAt: Date.now()
    });
    showNotification('TG 云盘上传失败', `${initialName}: ${errorMsg}`);
    throw err;
  }
}

function isReceivingEndMissing(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('Receiving end does not exist') ||
    msg.includes('Could not establish connection')
  );
}

async function sendMessageWithInject<T>(
  tabId: number,
  message: unknown
): Promise<RuntimeResponse<T> | undefined> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as RuntimeResponse<T> | undefined;
  } catch (err) {
    if (!isReceivingEndMissing(err) || !chrome.scripting?.executeScript) {
      throw err;
    }
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    });
    await new Promise((r) => setTimeout(r, 150));
    return (await chrome.tabs.sendMessage(tabId, message)) as RuntimeResponse<T> | undefined;
  }
}

async function getMergedSniffedResources(tabId: number): Promise<SniffResourcesResult> {
  const merged = new Map<string, SniffedResource>();
  let domWarning: string | undefined;

  try {
    const domRes = await sendMessageWithInject<SniffedResource[]>(tabId, {
      type: 'SNIFF_PAGE_RESOURCES'
    });
    if (domRes?.ok && Array.isArray(domRes.data)) {
      for (const item of domRes.data) {
        merged.set(item.url, item);
      }
    } else if (domRes && !domRes.ok) {
      domWarning = domRes.error;
    }
  } catch {
    domWarning = '当前页面不支持 DOM 脚本注入（如系统页或未刷新），仅展示网络捕获媒体';
  }

  const netMap = networkCache.get(tabId);
  if (netMap) {
    for (const [url, item] of netMap.entries()) {
      const existing = merged.get(url);
      if (existing) {
        if (!existing.size && item.size) existing.size = item.size;
        if (existing.mimeType.endsWith('/*') && item.mimeType) existing.mimeType = item.mimeType;
      } else {
        merged.set(url, item);
      }
    }
  }

  return {
    resources: Array.from(merged.values()),
    domWarning
  };
}

function sortTelegramCandidateTabs(tabs: chrome.tabs.Tab[]): chrome.tabs.Tab[] {
  const score = (tab: chrome.tabs.Tab): number => {
    let s = 0;
    const url = tab.url || '';
    if (url.includes('web.telegram.org/k')) s += 4;
    if (tab.active) s += 2;
    if (!tab.discarded) s += 1;
    if (url.includes('#')) s += 1;
    return s;
  };
  return [...tabs].sort((a, b) => score(b) - score(a));
}

async function checkTelegramWebLoginStatus(): Promise<TgWebLoginStatus> {
  const allTabs = await chrome.tabs.query({ url: 'https://web.telegram.org/*' });
  if (!allTabs.length) {
    return { state: 'no_tab' };
  }
  const nonDiscarded = allTabs.filter((t) => !t.discarded);
  const candidates = sortTelegramCandidateTabs(nonDiscarded.length ? nonDiscarded : allTabs).filter(
    (t): t is chrome.tabs.Tab & { id: number } => typeof t.id === 'number'
  );
  if (!candidates.length) {
    return { state: 'no_tab' };
  }

  let fallbackNotLoggedIn: TgWebLoginStatus | null = null;
  let fallbackNeedRefresh: TgWebLoginStatus | null = null;

  for (const tab of candidates) {
    try {
      const res = await sendMessageWithInject<{ loggedIn: boolean; url: string }>(tab.id, {
        type: 'CHECK_TG_WEB_STATUS'
      });
      if (res?.ok && res.data) {
        if (res.data.loggedIn) {
          return {
            state: 'logged_in',
            tabId: tab.id,
            url: res.data.url || tab.url
          };
        }
        if (!fallbackNotLoggedIn) {
          fallbackNotLoggedIn = {
            state: 'not_logged_in',
            tabId: tab.id,
            url: res.data.url || tab.url
          };
        }
      }
    } catch {
      if (!fallbackNeedRefresh) {
        fallbackNeedRefresh = { state: 'need_refresh', tabId: tab.id, url: tab.url };
      }
    }
  }

  return (
    fallbackNotLoggedIn ||
    fallbackNeedRefresh || { state: 'not_logged_in', tabId: candidates[0].id, url: candidates[0].url }
  );
}

async function getTelegramWebChatCandidates(): Promise<string[]> {
  const tabs = await chrome.tabs.query({ url: 'https://web.telegram.org/*' });
  const candidates = new Set<string>();
  for (const tab of tabs) {
    if (!tab.url) continue;
    try {
      const hash = new URL(tab.url).hash.replace(/^#/, '');
      if (!hash) continue;
      // Telegram Web K represents channels as #-5917764703 (Bot API uses -1005917764703)
      const negNum = /^-(\d+)$/.exec(hash);
      if (negNum) {
        const digits = negNum[1];
        if (digits.startsWith('100') && digits.length > 10) {
          candidates.add(`-${digits}`);
        } else {
          candidates.add(`-100${digits}`);
          candidates.add(`-${digits}`);
        }
        continue;
      }
      const userMatch = /^@?([A-Za-z0-9_]{5,})$/.exec(hash);
      if (userMatch && userMatch[1].toLowerCase() !== 'botfather') {
        candidates.add(`@${userMatch[1]}`);
      }
    } catch {
      // ignore invalid tab URLs
    }
  }
  return Array.from(candidates);
}

async function waitForTabComplete(tabId: number, timeoutMs = 15000): Promise<void> {
  const existing = await chrome.tabs.get(tabId);
  if (existing.status === 'complete') return;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('等待 Telegram Web K 加载超时'));
    }, timeoutMs);

    const listener = (updatedId: number, info: chrome.tabs.TabChangeInfo) => {
      if (updatedId === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function activateTabSafely(tabId: number): Promise<void> {
  try {
    await chrome.tabs.update(tabId, { active: true });
  } catch {
    await new Promise((r) => setTimeout(r, 200));
    await chrome.tabs.update(tabId, { active: true }).catch(() => {});
  }
}

async function runAutoSetupInTelegramTab(
  payload: AutoSetupPayload,
  callerTabId?: number
): Promise<AutoSetupResult> {
  const kTabs = await chrome.tabs.query({ url: 'https://web.telegram.org/k/*' });
  const sortedTabs = sortTelegramCandidateTabs(kTabs).filter(
    (t): t is chrome.tabs.Tab & { id: number } => typeof t.id === 'number'
  );

  let targetTab: (chrome.tabs.Tab & { id: number }) | undefined;
  let firstResponsiveTab: (chrome.tabs.Tab & { id: number }) | undefined;

  for (const candidate of sortedTabs) {
    try {
      const statusRes = await sendMessageWithInject<{ loggedIn: boolean; url: string }>(
        candidate.id,
        { type: 'CHECK_TG_WEB_STATUS' }
      );
      if (statusRes?.ok && statusRes.data) {
        if (!firstResponsiveTab) firstResponsiveTab = candidate;
        if (statusRes.data.loggedIn) {
          targetTab = candidate;
          break;
        }
      }
    } catch {
      // try next /k tab
    }
  }

  if (!targetTab) {
    targetTab = firstResponsiveTab;
  }

  if (!targetTab?.id) {
    const created = await chrome.tabs.create({ url: 'https://web.telegram.org/k/', active: true });
    if (!created.id) {
      throw new Error('无法打开 Telegram Web K 标签页');
    }
    targetTab = created as chrome.tabs.Tab & { id: number };
  } else {
    await activateTabSafely(targetTab.id);
  }

  await waitForTabComplete(targetTab.id);

  try {
    const res = await sendMessageWithInject<AutoSetupResult>(targetTab.id, {
      type: 'RUN_TG_WEB_AUTO_SETUP',
      payload
    });

    if (!res?.ok) {
      throw new Error(res?.error || 'Telegram Web 自动配置执行失败');
    }

    if (callerTabId) {
      await activateTabSafely(callerTabId);
    }
    return res.data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '自动配置失败';
    if (isReceivingEndMissing(msg)) {
      throw new Error('请先刷新一次已打开的 Telegram Web K 标签页后再试');
    }
    throw err;
  }
}

if (typeof chrome !== 'undefined' && chrome.runtime) {
  connectDrive(broadcastTask);
  chrome.runtime.onInstalled.addListener((details) => {
    setupContextMenus();
    if (details.reason === 'install') {
      void getConfig().then((cfg) => {
        if (!cfg.botToken || !cfg.chatId) {
          void chrome.tabs.create({
            url: chrome.runtime.getURL('options.html?onboarding=1')
          });
        }
      });
    }
  });
  setupContextMenus();

  chrome.webRequest?.onHeadersReceived.addListener(
    recordNetworkResource,
    { urls: ['<all_urls>'] },
    ['responseHeaders']
  );

  chrome.tabs?.onRemoved.addListener((tabId) => {
    networkCache.delete(tabId);
  });

  chrome.tabs?.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'loading' && changeInfo.url) {
      networkCache.delete(tabId);
    }
  });

  chrome.contextMenus?.onClicked.addListener((info, tab) => {
    const targetUrl =
      info.menuItemId === 'tg-save-link' ? info.linkUrl || info.srcUrl : info.srcUrl || info.linkUrl;
    if (!targetUrl) return;
    void uploadUrlToTelegram({
      url: targetUrl,
      pageTitle: tab?.title
    }).catch(() => {});
  });

  chrome.runtime.onMessage.addListener((message: RuntimeRequest, _sender, sendResponse) => {
    if (message?.type === 'CHECK_TG_WEB_LOGIN') {
      checkTelegramWebLoginStatus()
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '登录状态检测失败'
          })
        );
      return true;
    }

    if (message?.type === 'GET_TG_WEB_CHAT_CANDIDATES') {
      getTelegramWebChatCandidates()
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '提取频道候选 ID 失败'
          })
        );
      return true;
    }

    if (message?.type === 'AUTO_SETUP_TG_WEB') {
      runAutoSetupInTelegramTab(message.payload, _sender.tab?.id)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '自动配置失败'
          })
        );
      return true;
    }

    if (message?.type === 'GET_TAB_SNIFFED_RESOURCES') {
      getMergedSniffedResources(message.tabId)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '嗅探失败'
          })
        );
      return true;
    }

    if (message?.type === 'UPLOAD_URL_TO_TG') {
      uploadUrlToTelegram(message.payload, _sender)
        .then((record) => sendResponse({ ok: true, data: record }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '上传失败'
          })
        );
      return true;
    }

    if (message?.type === 'BATCH_UPLOAD_URLS_TO_TG') {
      (async () => {
        const { items, folderId } = message.payload;
        const results: Array<{ url: string; ok: boolean; error?: string }> = [];
        const concurrency = 2;
        let cursor = 0;

        const worker = async () => {
          while (cursor < items.length) {
            const idx = cursor;
            cursor += 1;
            const item = items[idx];
            try {
              await uploadUrlToTelegram({
                ...item,
                folderId: folderId ?? item.folderId
              });
              results.push({ url: item.url, ok: true });
            } catch (err) {
              results.push({
                url: item.url,
                ok: false,
                error: err instanceof Error ? err.message : '上传失败'
              });
            }
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
        );
        sendResponse({ ok: true, data: results });
      })().catch((err) =>
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : '批量上传失败'
        })
      );
      return true;
    }

    return false;
  });
}

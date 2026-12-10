import {
  extractFilenameFromUrl,
  getFileExtension,
  inferCategory,
  type FileCategory,
  type SniffedResource
} from '../shared/types';
import {
  openBotFatherChat,
  runTelegramWebAutoSetup,
  type AutoSetupPayload
} from './tg-web-automator';

export { openBotFatherChat };

const DOC_URL_EXTS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',
  'txt',
  'md',
  'csv',
  'epub'
]);

const VIDEO_URL_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'm3u8']);
const IMAGE_URL_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif', 'bmp']);

function resolveHttpUrl(raw: string | null | undefined, baseHref: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('mailto:')) {
    return null;
  }
  if (trimmed.startsWith('data:')) {
    return null;
  }
  if (trimmed.startsWith('blob:')) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseHref);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.href;
  } catch {
    return null;
  }
}

function parseSrcsetUrls(srcset: string | null | undefined, baseHref: string): string[] {
  if (!srcset) return [];
  const results: string[] = [];
  for (const part of srcset.split(',')) {
    const candidate = part.trim().split(/\s+/)[0];
    const url = resolveHttpUrl(candidate, baseHref);
    if (url) results.push(url);
  }
  return results;
}

function hashId(url: string): string {
  let h = 2166136261;
  for (let i = 0; i < url.length; i += 1) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `res_${(h >>> 0).toString(36)}`;
}

export function collectPageResources(doc: Document, win: Window): SniffedResource[] {
  const baseHref = win.location?.href || 'https://localhost/';
  const pageTitle = doc.title || '';
  const map = new Map<string, SniffedResource>();

  const addResource = (
    rawUrl: string | null | undefined,
    forcedCategory?: FileCategory,
    extra?: { width?: number; height?: number; mimeType?: string; filenameHint?: string }
  ) => {
    const url = resolveHttpUrl(rawUrl, baseHref);
    if (!url) return;

    const existing = map.get(url);
    if (existing) {
      if (!existing.width && extra?.width) existing.width = extra.width;
      if (!existing.height && extra?.height) existing.height = extra.height;
      return;
    }

    const filename =
      extra?.filenameHint?.trim() || extractFilenameFromUrl(url, null, extra?.mimeType);
    const category = forcedCategory || inferCategory(filename, extra?.mimeType);
    const mimeType =
      extra?.mimeType ||
      (category === 'image'
        ? 'image/*'
        : category === 'video'
          ? 'video/*'
          : category === 'document'
            ? 'application/octet-stream'
            : 'application/octet-stream');

    map.set(url, {
      id: hashId(url),
      url,
      filename,
      category,
      mimeType,
      width: extra?.width,
      height: extra?.height,
      source: 'dom',
      pageUrl: baseHref,
      pageTitle
    });
  };

  // 1. <img> elements
  doc.querySelectorAll('img').forEach((img) => {
    const w = img.naturalWidth || img.width || 0;
    const h = img.naturalHeight || img.height || 0;
    if (w === 1 && h === 1) return; // skip 1x1 tracking pixels

    const candidates = [
      img.currentSrc,
      img.getAttribute('src'),
      img.getAttribute('data-src'),
      img.getAttribute('data-original'),
      img.getAttribute('data-lazy-src')
    ];
    for (const c of candidates) {
      if (c) {
        addResource(c, 'image', {
          width: w || undefined,
          height: h || undefined,
          filenameHint: img.getAttribute('alt') && !getFileExtension(c) ? undefined : undefined
        });
      }
    }
    for (const srcUrl of parseSrcsetUrls(img.getAttribute('srcset'), baseHref)) {
      addResource(srcUrl, 'image', { width: w || undefined, height: h || undefined });
    }
  });

  // 2. <picture> <source>
  doc.querySelectorAll('picture source').forEach((source) => {
    for (const srcUrl of parseSrcsetUrls(source.getAttribute('srcset'), baseHref)) {
      addResource(srcUrl, 'image');
    }
  });

  // 3. CSS background-image on visible blocks (capped to keep DOM scan instant)
  const allEls = doc.querySelectorAll('*');
  const maxScan = Math.min(allEls.length, 350);
  for (let i = 0; i < maxScan; i += 1) {
    const el = allEls[i];
    const inlineBg = (el as HTMLElement).style?.backgroundImage || '';
    const bg = inlineBg || (win.getComputedStyle ? win.getComputedStyle(el).backgroundImage : '');
    if (!bg || bg === 'none' || !bg.includes('url(')) continue;
    const matches = bg.matchAll(/url\(["']?([^"')]+)["']?\)/g);
    for (const m of matches) {
      addResource(m[1], 'image');
    }
  }

  // 4. <video> and <source>
  doc.querySelectorAll('video').forEach((video) => {
    const poster = video.getAttribute('poster');
    if (poster) addResource(poster, 'image');
    const directSrc = video.currentSrc || video.getAttribute('src');
    if (directSrc) addResource(directSrc, 'video', { mimeType: 'video/mp4' });
    video.querySelectorAll('source').forEach((srcEl) => {
      addResource(srcEl.getAttribute('src'), 'video', {
        mimeType: srcEl.getAttribute('type') || 'video/mp4'
      });
    });
  });

  // 5. <a href>, <embed>, <object>, <iframe> for documents, videos, and image links
  doc.querySelectorAll('a[href]').forEach((anchor) => {
    const href = anchor.getAttribute('href');
    const url = resolveHttpUrl(href, baseHref);
    if (!url) return;
    const ext = getFileExtension(url);
    if (DOC_URL_EXTS.has(ext)) {
      addResource(url, 'document');
    } else if (VIDEO_URL_EXTS.has(ext)) {
      addResource(url, 'video');
    } else if (IMAGE_URL_EXTS.has(ext)) {
      addResource(url, 'image');
    }
  });

  doc.querySelectorAll('embed[src], iframe[src], object[data]').forEach((el) => {
    const raw = el.getAttribute('src') || el.getAttribute('data');
    const url = resolveHttpUrl(raw, baseHref);
    if (!url) return;
    const ext = getFileExtension(url);
    if (DOC_URL_EXTS.has(ext)) {
      addResource(url, 'document');
    } else if (VIDEO_URL_EXTS.has(ext)) {
      addResource(url, 'video');
    }
  });

  return Array.from(map.values());
}

export function detectTelegramWebLogin(win: Window): { loggedIn: boolean; url: string } {
  const url = win.location?.href || '';
  try {
    const ls = win.localStorage;
    if (!ls) return { loggedIn: false, url };
    const authKeys = [
      'user_auth',
      'account1',
      'account2',
      'dc1_auth_key',
      'dc2_auth_key',
      'dc3_auth_key',
      'dc4_auth_key',
      'dc5_auth_key'
    ];
    const loggedIn = authKeys.some((key) => {
      const val = ls.getItem(key);
      return Boolean(val && val !== 'null' && val !== 'undefined' && val !== '{}');
    });
    return { loggedIn, url };
  } catch {
    return { loggedIn: false, url };
  }
}

const LISTENER_KEY = '__TG_CLOUD_LISTENER_RUNTIME_ID__';

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  const winRecord = window as unknown as Record<string, unknown>;
  if (winRecord[LISTENER_KEY] !== chrome.runtime.id) {
    winRecord[LISTENER_KEY] = chrome.runtime.id;
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === 'SNIFF_PAGE_RESOURCES') {
        try {
          const resources = collectPageResources(document, window);
          sendResponse({ ok: true, data: resources });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : '页面资源扫描失败'
          });
        }
        return true;
      }
      if (message?.type === 'CHECK_TG_WEB_STATUS') {
        sendResponse({ ok: true, data: detectTelegramWebLogin(window) });
        return true;
      }
      if (message?.type === 'RUN_TG_WEB_AUTO_SETUP') {
        runTelegramWebAutoSetup(message.payload as AutoSetupPayload)
          .then((data) => sendResponse({ ok: true, data }))
          .catch((err) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : 'Telegram Web 自动配置失败'
            })
          );
        return true;
      }
      return false;
    });
  }
}

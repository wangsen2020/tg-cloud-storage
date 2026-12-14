import { uiLocale } from '../shared/i18n/locale';
import { contentText as t } from '../shared/i18n/content';
import { isTelegramVideoSource, readTelegramMedia, telegramMediaLimit } from '../shared/telegram-page-media';
import { mountDocumentLinks } from './document-links';
import type { RuntimeRequest, RuntimeResponse, UploadResourcePayload } from '../shared/messages';
import { getFileExtension } from '../shared/types';

const isTelegram = () => location.origin === 'https://web.telegram.org';
const telegramPhotoSelector = '.bubble .attachment img.media-photo:not(.document-thumb)';
const telegramAttachment = '.bubble .attachment, .bubble .album-item-media';
const videoMarker = 'video:not(.media-sticker), .video-time, .video-play, .video-duration';
type MediaTarget = HTMLImageElement | HTMLVideoElement | HTMLElement;
const hostId = 'tg-cloud-media-save';
const cloudIcon = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18a5 5 0 0 1-1-9.9 7 7 0 0 1 13.4-1.2A5.6 5.6 0 0 1 18 18M12 21V11m-3 3 3-3 3 3"/></svg>';

function videoFor(target: MediaTarget): HTMLVideoElement | undefined {
  if (target instanceof HTMLVideoElement) return target;
  return isTelegram() && target.matches(telegramAttachment)
    ? target.querySelector<HTMLVideoElement>('video:not(.media-sticker)') ?? undefined
    : undefined;
}

function mediaUrl(target: MediaTarget): string | undefined {
  const video = videoFor(target);
  const media = video ?? (target instanceof HTMLImageElement ? target : undefined);
  const raw = media?.currentSrc || media?.getAttribute('src') || media?.querySelector('source[src]')?.getAttribute('src');
  if (!raw) return;
  try {
    const url = new URL(raw, document.baseURI);
    if (isTelegram() && url.protocol === 'blob:' && url.origin === location.origin &&
        (video || media?.matches(telegramPhotoSelector))) return url.href;
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return;
    if (video && ['m3u8', 'mpd'].includes(getFileExtension(url.href))) return;
    return url.href;
  } catch { return; }
}

export function mountMediaSave() {
  document.getElementById(hostId)?.remove();
  const host = document.createElement('div');
  host.id = hostId;
  host.lang = uiLocale;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{all:initial;position:fixed;z-index:2147483647;pointer-events:none}
    button{pointer-events:auto;box-sizing:border-box;width:32px;height:32px;display:grid;place-items:center;padding:0;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#075985;cursor:pointer;touch-action:manipulation;box-shadow:0 2px 8px #0003}
    button:hover{background:#e0f2fe}button:focus-visible{outline:2px solid #0284c7;outline-offset:2px}button[aria-disabled=true]{cursor:wait}
    [hidden]{display:none!important}
    output{display:block;box-sizing:border-box;width:max-content;max-width:min(260px,calc(100vw - 20px));padding:5px 10px;border-radius:6px;background:#0f172a;color:#fff;font:13px/1.45 system-ui;overflow-wrap:anywhere}
    .tip{position:absolute;right:0;top:37px}
    button:not(:hover):not(:focus-visible)+.tip{opacity:0}
    .status{position:fixed;right:15px;bottom:15px;padding-inline-end:26px;pointer-events:auto}
    .status button{position:absolute;inset: -5px -5px auto auto;width:24px;height:24px;z-index:1}
    @media(pointer:coarse){button{width:44px;height:44px}.tip{top:49px}}
  </style><button type="button" hidden aria-label="${t.saveToDrive}" aria-describedby="tg-tip">${cloudIcon}</button><output class="tip" id="tg-tip" hidden>${t.saveToDrive}</output><output class="status" aria-live="polite" hidden><span></span><button type="button" aria-label="${t.dismiss}">×</button></output>`;
  const button = root.querySelector('button')!;
  const tip = root.querySelector<HTMLOutputElement>('.tip')!;
  const status = root.querySelector<HTMLOutputElement>('.status')!;
  const label = status.querySelector('span')!;
  document.documentElement.append(host);
  let target: MediaTarget | undefined;
  let noticeTimer: number;
  let animationFrame = 0;
  const uploading = new Set<string>();

  function layout() {
    const anchor = target?.closest('[data-testid="tweetPhoto"]') ?? target;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : undefined;
    const size = matchMedia('(pointer:coarse)').matches ? 44 : 32;
    const url = target && mediaUrl(target);
    const pendingTelegramVideo = !!target?.matches(telegramAttachment) && isTelegram();
    const visible = !!rect && (!!url || pendingTelegramVideo) && rect.width >= 96 && rect.height >= 64 &&
      rect.bottom >= size + 10 && rect.right >= size + 10 && rect.top < innerHeight - size && rect.left < innerWidth - size;
    button.hidden = tip.hidden = !visible;
    if (!visible || !rect) return;
    const x = Math.max(5, Math.min(rect.right - size - 5, innerWidth - size - 5));
    const y = Math.max(5, rect.top + 5);
    host.style.left = x + 'px';
    host.style.top = y + 'px';
    button.setAttribute('aria-disabled', String(!!url && uploading.has(url)));
    tip.textContent = url && uploading.has(url) ? t.uploading : t.saveToDrive;
  }

  function findMedia(node: Element): MediaTarget | undefined {
    const attachment = isTelegram() ? node.closest<HTMLElement>(telegramAttachment) : null;
    const telegramVideo = attachment && (attachment.matches(videoMarker) || attachment.querySelector(videoMarker));
    const media = attachment
      ? (telegramVideo ? attachment : attachment.querySelector(telegramPhotoSelector))
      : node.closest('img,video') ??
        (node.matches('a,button') ? node.querySelector('video,img') : null) ??
        node.closest('[data-testid="tweetPhoto"]')?.querySelector('img');
    return media instanceof HTMLElement ? media : undefined;
  }

  function showFor(node: EventTarget | null) {
    if (node === host || !(node instanceof Element)) return;
    const next = findMedia(node);
    if (target !== next || button.hidden) {
      target = next;
      layout();
    }
  }
  function reposition() {
    if (!target || animationFrame) return;
    animationFrame = requestAnimationFrame(() => {
      animationFrame = 0;
      layout();
    });
  }
  const listeners = new AbortController();
  const options = { capture: true, passive: true, signal: listeners.signal };
  function handlePageEvent(event: Event) {
    if (!chrome.runtime.id || (document.getElementById(hostId) && document.getElementById(hostId) !== host)) {
      listeners.abort();
      return;
    }
    if (!host.isConnected) document.documentElement.append(host);
    showFor(event.target);
    // Put the action immediately after the focused media or its link in the tab order.
    if (event.type === 'focusin' && target && event.target instanceof HTMLElement &&
        event.target !== host && !document.fullscreenElement && !isTelegram()) {
      const anchor = event.target.closest('a,button,picture') ?? event.target;
      anchor.after(host);
    }
  }
  document.addEventListener('pointerover', handlePageEvent, options);
  document.addEventListener('focusin', handlePageEvent, options);
  if (isTelegram()) {
    window.addEventListener('hashchange', () => {
      target = undefined;
      layout();
    }, { signal: listeners.signal });
    document.addEventListener('pointermove', event => {
      if (!target?.isConnected) handlePageEvent(event);
    }, options);
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') handlePageEvent(event);
  }, options);
  window.addEventListener('scroll', reposition, options);
  window.addEventListener('resize', reposition, { signal: listeners.signal });
  document.addEventListener('fullscreenchange', () => {
    const fullscreen = document.fullscreenElement;
    (fullscreen && !(fullscreen instanceof HTMLVideoElement) ? fullscreen : document.documentElement).append(host);
    reposition();
  }, { signal: listeners.signal });

  function notify(text: string, duration = 4500) {
    clearTimeout(noticeTimer);
    status.hidden = false;
    label.textContent = text;
    if (duration > 0) noticeTimer = window.setTimeout(() => { status.hidden = true; }, duration);
  }
  status.querySelector('button')!.addEventListener('click', () => { status.hidden = true; });
  async function save(url: string, expectedDocument = false, onState = () => {}, telegramVideo = false) {
    if (uploading.has(url)) return;
    uploading.add(url);
    onState();
    layout();
    notify(t.saving, 0);
    try {
      const payload: UploadResourcePayload = { url, pageTitle: document.title, expectedDocument };
      if (telegramVideo && isTelegramVideoSource(new URL(url))) {
        payload.telegramStream = true;
      } else if (url.startsWith('blob:')) {
        const media = await readTelegramMedia(url, telegramVideo, telegramMediaLimit);
        if (!media.ok) throw new Error(media.error);
        payload.mimeType = media.mimeType;
        payload.inlineMedia = media.data;
      }
      const message: RuntimeRequest = { type: 'UPLOAD_URL_TO_TG', payload };
      const response = await chrome.runtime.sendMessage(message) as RuntimeResponse | undefined;
      if (!response?.ok) throw new Error(response?.error || t.reload);
      notify(t.saved);
    } catch (error) {
      notify(error instanceof Error && !/context invalidated/i.test(error.message)
        ? error.message : t.retry, 7000);
    } finally {
      uploading.delete(url);
      onState();
      layout();
    }
  }
  button.addEventListener('click', event => {
    if (!event.isTrusted) return;
    event.stopPropagation();
    if (target?.isConnected && isTelegram()) target = findMedia(target);
    const url = target?.isConnected && mediaUrl(target);
    if (url) void save(url, false, undefined, !!target && isTelegram() && !!videoFor(target));
    else if (target?.matches(telegramAttachment)) notify(t.playFirst, 7000);
  });
  mountDocumentLinks(host, cloudIcon, (url, update) => save(url, true, () => update(uploading.has(url))));
}

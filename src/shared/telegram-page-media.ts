import { mediaMessages } from './i18n/messages/media';

export const telegramMediaLimit = 24 * 1024 * 1024;
export type TelegramPageMedia =
  | { ok: true; mimeType: string; data: string }
  | { ok: false; error: string };

export function isTelegramVideoStream(url: URL) {
  return url.origin === 'https://web.telegram.org' && /^\/(k|a)\/(stream|progressive)\//.test(url.pathname);
}

export function isTelegramVideoSource(url: URL) {
  return isTelegramVideoStream(url) || (url.protocol === 'blob:' && url.origin === 'https://web.telegram.org');
}

export type TelegramMediaRange =
  | { ok: true; mimeType: string; data: string; next: number; total: number }
  | { ok: false; error: string };

// Runs in MAIN world: Telegram's service worker does not serve media to an
// extension's isolated-world fetch. Bound each script result, not the video.
export async function readTelegramMediaRange(url: string, offset: number, messages = mediaMessages): Promise<TelegramMediaRange> {
  try {
    const source = new URL(url);
    const maxBytes = 1024 * 1024;
    if (location.origin !== 'https://web.telegram.org' || source.origin !== location.origin ||
        !(source.protocol === 'blob:' || /^\/(k|a)\/(stream|progressive)\//.test(source.pathname)) ||
        !Number.isSafeInteger(offset) || offset < 0 ||
        !Array.from(document.querySelectorAll('video')).some(player =>
          player.currentSrc === url || player.src === url ||
          Array.from(player.querySelectorAll('source')).some(item => item.src === url))) {
      throw Error(messages.urlChanged);
    }
    const response = await fetch(url, {
      headers: { Range: offset === 0 ? 'bytes=0-0' : `bytes=${offset}-${offset + maxBytes - 1}` },
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw Error(messages.videoHttp.replace('{status}', String(response.status)));
    const mimeType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    if (!/^video\/(mp4|webm|quicktime)$/.test(mimeType)) throw Error(messages.noVideo);
    const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
    if (response.status !== 206 || !match) throw Error(messages.unverified);
    const start = Number(match[1]), end = Number(match[2]), total = Number(match[3]);
    if (![start, end, total].every(Number.isSafeInteger) || start !== offset || end < start ||
        end >= total || end - start + 1 > maxBytes) throw Error(messages.invalidPart);
    const reader = response.body?.getReader();
    if (!reader) throw Error(messages.emptyPart);
    const bytes = new Uint8Array(end - start + 1);
    let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (length + value.length > bytes.length) throw Error(messages.lengthMismatch);
        bytes.set(value, length);
        length += value.length;
      }
    } finally { await reader.cancel().catch(() => {}); }
    if (length !== bytes.length) throw Error(messages.incompletePart);
    let data = '';
    for (let i = 0; i < bytes.length; i += 24 * 1024) {
      data += btoa(String.fromCharCode(...bytes.subarray(i, i + 24 * 1024)));
    }
    return { ok: true, mimeType, data, next: end + 1, total };
  } catch (error) {
    return { ok: false, error: error instanceof Error && !['TypeError', 'TimeoutError'].includes(error.name)
      ? error.message : (messages.videoTimeout) };
  }
}

// Chrome serializes this function when it runs in Telegram's page. Keep it self-contained.
export async function readTelegramMedia(
  url: string,
  video: boolean,
  limit: number,
  verifyPlayer = false,
  messages = mediaMessages
): Promise<TelegramPageMedia> {
  try {
    const source = new URL(url);
    const ranged = video && source.origin === 'https://web.telegram.org' &&
      /^\/(k|a)\/(stream|progressive)\//.test(source.pathname);
    if (verifyPlayer && (!ranged || location.origin !== source.origin ||
      !Array.from(document.querySelectorAll('video')).some(player =>
        player.currentSrc === url || player.src === url || Array.from(player.querySelectorAll('source')).some(item => item.src === url)))) {
      return { ok: false, error: (messages.sourceChanged) };
    }
    async function encode(blob: Blob, mimeType: string): Promise<TelegramPageMedia> {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let data = '';
      // 24 KiB is divisible by three, so only the final block carries Base64 padding.
      for (let i = 0; i < bytes.length; i += 24 * 1024) {
        data += btoa(String.fromCharCode(...bytes.subarray(i, i + 24 * 1024)));
      }
      return { ok: true, mimeType, data };
    }
    const limitError = (messages.sizeLimit.replace('{limit}', String(limit / 1024 / 1024)));
    let offset = 0;
    let total = 0;
    let mediaType = '';
    const parts: Blob[] = [];
    do {
      const range = offset === 0 ? 'bytes=0-0' : `bytes=${offset}-`;
      const response = await fetch(url, {
        headers: ranged ? { Range: range } : undefined,
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) {
        throw new Error(messages.mediaHttp.replace('{status}', String(response.status)));
      }
      const type = response.headers.get('content-type')?.split(';')[0].toLowerCase() || '';
      const validType = video ? /^video\/(mp4|webm|quicktime)$/.test(type) : /^image\/(jpeg|png|webp|gif)$/.test(type);
      if (!validType || (mediaType && type !== mediaType)) throw new Error(messages.noMedia);
      mediaType = type;
      if (Number(response.headers.get('content-length')) > limit) throw new Error(limitError);
      if (response.status === 200 && offset === 0) {
        const blob = await response.blob();
        if (!blob.size || blob.size > limit) throw new Error(messages.invalidSize);
        return encode(blob, type);
      }
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
      if (!ranged || response.status !== 206 || !match) throw new Error(messages.rangeFailed);
      const [, rawStart, rawEnd, rawTotal] = match;
      const start = Number(rawStart), last = Number(rawEnd), size = Number(rawTotal);
      if (size > limit) throw new Error(limitError);
      if (start !== offset || last < start || last >= size || (total && total !== size)) {
        throw new Error(messages.sequence);
      }
      const part = await response.blob();
      if (part.size !== last - start + 1) throw new Error(messages.truncated);
      parts.push(part);
      total = size;
      offset = last + 1;
    } while (offset < total);
    return encode(new Blob(parts, { type: mediaType }), mediaType);
  } catch (err) {
    const message = err instanceof Error && err.name !== 'TypeError' && err.name !== 'TimeoutError'
      ? err.message : (messages.mediaTimeout);
    return { ok: false, error: message };
  }
}

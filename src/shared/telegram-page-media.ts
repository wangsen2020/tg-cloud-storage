export const telegramMediaLimit = 24 * 1024 * 1024;
export type TelegramPageMedia =
  | { ok: true; mimeType: string; data: string }
  | { ok: false; error: string };

export function isTelegramVideoStream(url: URL) {
  return url.origin === 'https://web.telegram.org' && /^\/(k|a)\/(stream|progressive)\//.test(url.pathname);
}

// Chrome serializes this function when it runs in Telegram's page. Keep it self-contained.
export async function readTelegramMedia(
  url: string,
  video: boolean,
  limit: number,
  verifyPlayer = false
): Promise<TelegramPageMedia> {
  try {
    const source = new URL(url);
    const ranged = video && source.origin === 'https://web.telegram.org' &&
      /^\/(k|a)\/(stream|progressive)\//.test(source.pathname);
    if (verifyPlayer && (!ranged || location.origin !== source.origin ||
      !Array.from(document.querySelectorAll('video')).some(player =>
        player.currentSrc === url || player.src === url || Array.from(player.querySelectorAll('source')).some(item => item.src === url)))) {
      return { ok: false, error: '视频地址已经变化，请回到视频上重新点击保存' };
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
    const limitError = `视频超过网页直存上限（${limit / 1024 / 1024} MiB），请用 Telegram 下载后上传到网盘`;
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
        throw new Error(`Telegram 返回 HTTP ${response.status}。请先播放视频，再点击保存。`);
      }
      const type = response.headers.get('content-type')?.split(';')[0].toLowerCase() || '';
      const validType = video ? /^video\/(mp4|webm|quicktime)$/.test(type) : /^image\/(jpeg|png|webp|gif)$/.test(type);
      if (!validType || (mediaType && type !== mediaType)) throw new Error('Telegram 尚未返回可保存的原媒体');
      mediaType = type;
      if (Number(response.headers.get('content-length')) > limit) throw new Error(limitError);
      if (response.status === 200 && offset === 0) {
        const blob = await response.blob();
        if (!blob.size || blob.size > limit) throw new Error('文件大小不适合网页直存，请先下载再上传');
        return encode(blob, type);
      }
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
      if (!ranged || response.status !== 206 || !match) throw new Error('无法验证 Telegram 视频分段');
      const [, rawStart, rawEnd, rawTotal] = match;
      const start = Number(rawStart), last = Number(rawEnd), size = Number(rawTotal);
      if (size > limit) throw new Error(limitError);
      if (start !== offset || last < start || last >= size || (total && total !== size)) {
        throw new Error('Telegram 视频分段不连续，请重试');
      }
      const part = await response.blob();
      if (part.size !== last - start + 1) throw new Error('Telegram 视频分段不完整，请重试');
      parts.push(part);
      total = size;
      offset = last + 1;
    } while (offset < total);
    return encode(new Blob(parts, { type: mediaType }), mediaType);
  } catch (err) {
    const message = err instanceof Error && err.name !== 'TypeError' && err.name !== 'TimeoutError'
      ? err.message : 'Telegram 读取媒体超时或连接失败，请确认视频可以播放后重试';
    return { ok: false, error: message };
  }
}

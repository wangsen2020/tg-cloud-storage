import { readTelegramMediaRange, type TelegramMediaRange } from '../shared/telegram-page-media';

// Only one bounded range crosses the page/extension boundary at a time.
// The resulting Blob is staged by the normal persistent upload pipeline.
export async function collectTelegramVideo(
  read: (offset: number) => Promise<TelegramMediaRange>,
  progress?: (bytes: number, total: number) => void
): Promise<Blob> {
  const parts: Blob[] = [];
  let offset = 0, total = 0, mimeType = '';
  do {
    let result: TelegramMediaRange | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      result = await read(offset);
      if (result.ok) break;
    }
    if (!result?.ok) throw Error(result?.error || '无法读取 Telegram 视频，请刷新后重试');
    if (!Number.isSafeInteger(result.total) || result.total <= 0 ||
        !Number.isSafeInteger(result.next) || result.next <= offset || result.next > result.total ||
        (total && result.total !== total) || (mimeType && mimeType !== result.mimeType) ||
        !/^video\/(mp4|webm|quicktime)$/.test(result.mimeType) ||
        result.data.length > Math.ceil(1024 * 1024 / 3) * 4) {
      throw Error('Telegram 视频分段不一致，请重新保存');
    }
    const raw = atob(result.data);
    if (raw.length !== result.next - offset || raw.length > 1024 * 1024) {
      throw Error('Telegram 视频分段不完整，请重新保存');
    }
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    parts.push(new Blob([bytes]));
    offset = result.next;
    total = result.total;
    mimeType = result.mimeType;
    progress?.(offset, total);
  } while (offset < total);
  return new Blob(parts, { type: mimeType });
}

export async function readTelegramVideoFromTab(
  url: string, tabId: number, frameId: number,
  progress?: (bytes: number, total: number) => void
) {
  return collectTelegramVideo(async offset => {
    const [execution] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [frameId] }, world: 'MAIN',
      func: readTelegramMediaRange, args: [url, offset]
    });
    return execution?.result ?? { ok: false, error: '无法读取 Telegram 页面，请刷新后重试' };
  }, progress);
}

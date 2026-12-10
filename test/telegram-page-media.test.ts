import { it, expect, vi } from 'vitest';
import { readTelegramMedia, telegramMediaLimit } from '../src/shared/telegram-page-media';

it('assembles Telegram video ranges and refuses a JPEG response for a video', async () => {
  const stream = 'https://web.telegram.org/k/stream/test';
  const first = new Response(new Uint8Array([1, 2]), {
    status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-1/3' }
  });
  const second = new Response(new Uint8Array([3]), {
    status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 2-2/3' }
  });
  const fetchMock = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    .mockResolvedValueOnce(new Response('poster', { headers: { 'Content-Type': 'image/jpeg' } }));
  vi.stubGlobal('fetch', fetchMock);
  try {
    const media = await readTelegramMedia(stream, true, telegramMediaLimit);
    expect(media).toEqual({ ok: true, mimeType: 'video/mp4', data: 'AQID' });
    expect(fetchMock).toHaveBeenNthCalledWith(2, stream, expect.objectContaining({ headers: { Range: 'bytes=2-' } }));
    expect(await readTelegramMedia(stream, true, telegramMediaLimit)).toEqual({ok:false,error:expect.stringContaining('原媒体')});
  } finally {
    vi.unstubAllGlobals();
  }
});

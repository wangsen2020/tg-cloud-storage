import zhMedia from '../src/shared/i18n/messages/media/zh-CN.json';
import { it, expect, vi } from 'vitest';
import { readTelegramMedia, readTelegramMediaRange, telegramMediaLimit } from '../src/shared/telegram-page-media';
import { collectTelegramVideo } from '../src/background/telegram-media';

it.each(['https://web.telegram.org/k/stream/test', 'blob:https://web.telegram.org/test'])
('reads bounded MAIN-world ranges from %s even when the original exceeds 24 MiB', async (stream) => {
  const player = document.createElement('video');
  player.src = stream;
  document.body.append(player);
  vi.stubGlobal('location', { origin: 'https://web.telegram.org' });
  const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2]), {
    status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-1/28000000' }
  }));
  vi.stubGlobal('fetch', fetchMock);
  try {
    expect(await readTelegramMediaRange(stream, 0)).toEqual({ok:true,mimeType:'video/mp4',data:'AQI=',next:2,total:28000000});
    expect(fetchMock.mock.calls[0][1].headers.Range).toBe('bytes=0-0');
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1]), {
      status:206, headers:{'Content-Type':'video/mp4','Content-Range':'bytes 3-3/28000000'}
    }));
    expect(await readTelegramMediaRange(stream, 2)).toEqual({ok:false,error:expect.stringContaining('out of sequence')});
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1]), {
      status:206, headers:{'Content-Type':'image/jpeg','Content-Range':'bytes 2-2/28000000'}
    }));
    expect(await readTelegramMediaRange(stream, 2, zhMedia)).toEqual({ok:false,error:expect.stringContaining('原视频')});
  } finally { player.remove(); vi.unstubAllGlobals(); }
});

it('collects a >24 MiB video with bounded messages, retries only the failed read and rejects changed totals', async () => {
  const part = new Uint8Array(1024 * 1024).fill(73);
  const data = btoa(String.fromCharCode(...part.subarray(0, 3))).repeat(349525) + 'SQ==';
  const total = 26 * part.length + 3;
  const read = vi.fn(async (offset: number) => ({ok:true as const,mimeType:'video/mp4',
    data:offset + part.length <= total ? data : 'AQID',next:Math.min(total,offset+part.length),total}));
  const video = await collectTelegramVideo(read);
  expect(video.size).toBe(total);
  expect(video.type).toBe('video/mp4');
  expect(read).toHaveBeenCalledTimes(27);
  expect([...new Uint8Array(await video.slice(-3).arrayBuffer())]).toEqual([1,2,3]);
  const broken = vi.fn().mockResolvedValueOnce({ok:false,error:'temporary'})
    .mockResolvedValueOnce({ok:true,mimeType:'video/mp4',data:'AQI=',next:2,total:3})
    .mockResolvedValueOnce({ok:true,mimeType:'video/mp4',data:'Aw==',next:3,total:4});
  await expect(collectTelegramVideo(broken)).rejects.toThrow('inconsistent');
  expect(broken.mock.calls.map(args=>args[0])).toEqual([0,0,2]);
});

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
    expect(await readTelegramMedia(stream, true, telegramMediaLimit)).toEqual({ok:false,error:expect.stringContaining('original media')});
  } finally {
    vi.unstubAllGlobals();
  }
});

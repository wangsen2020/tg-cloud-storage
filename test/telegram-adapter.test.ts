import { describe, expect, it, vi } from 'vitest';
import { TelegramBotAdapter } from '../src/storage/adapters/telegram';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('TelegramBotAdapter', () => {
  it('reports a channel refusal separately from an already missing message', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ ok: false, error_code: 400, description: "Bad Request: message can't be deleted" }, 400)
    );
    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '-100123', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );
    await expect(adapter.deleteChunks([{ index: 0, fileId: 'part', messageId: 12, size: 1 }]))
      .rejects.toThrow('Telegram refused to delete the channel message');
  });

  it('tests connection using getMe and getChat', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ ok: true, result: { id: 1, username: 'my_drive_bot' } })
      )
      .mockResolvedValueOnce(
        jsonResponse({ ok: true, result: { id: -100123, title: 'My Private Cloud', type: 'channel' } })
      );

    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '-100123', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );

    const info = await adapter.testConnection();
    expect(info).toEqual({
      ok: true,
      botUsername: '@my_drive_bot',
      chatTitle: 'My Private Cloud'
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('splits files larger than chunkSizeMB into multiple chunks and merges on download', async () => {
    // 11 MB blob with 5 MB chunk limit -> 3 chunks (5 + 5 + 1)
    const size = 11 * 1024 * 1024;
    const bytes = new Uint8Array(size);
    bytes[0] = 65; // 'A'
    bytes[5 * 1024 * 1024] = 66; // 'B'
    bytes[10 * 1024 * 1024] = 67; // 'C'
    const blob = new Blob([bytes], { type: 'application/octet-stream' });

    const uploadedParts: Uint8Array[] = [];
    let msgCounter = 100;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/sendDocument')) {
        const form = init?.body as FormData;
        const doc = form.get('document') as File;
        const buf = new Uint8Array(await doc.arrayBuffer());
        uploadedParts.push(buf);
        const idx = uploadedParts.length;
        msgCounter += 1;
        return jsonResponse({
          ok: true,
          result: {
            message_id: msgCounter,
            document: {
              file_id: `file_${idx}`,
              file_size: buf.byteLength,
              file_name: doc.name
            }
          }
        });
      }
      if (url.includes('/getFile?file_id=')) {
        const id = url.split('file_id=')[1];
        return jsonResponse({
          ok: true,
          result: { file_id: id, file_path: `docs/${id}.bin` }
        });
      }
      if (url.includes('/file/bot123:ABC/docs/')) {
        const match = /file_(\d+)\.bin/.exec(url);
        const idx = Number(match?.[1] || 1) - 1;
        return new Response(new Blob([uploadedParts[idx] as BlobPart]), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '-100123', chunkSizeMB: 5 },
      { fetchImpl: fetchMock }
    );

    const progressMarks: number[] = [];
    const chunks = await adapter.uploadBlob(
      blob,
      'lecture.mp4',
      'video/mp4',
      (p) => progressMarks.push(p)
    );

    expect(chunks).toHaveLength(3);
    expect(chunks.map((c) => c.size)).toEqual([
      5 * 1024 * 1024,
      5 * 1024 * 1024,
      1 * 1024 * 1024
    ]);
    expect(progressMarks[progressMarks.length - 1]).toBe(100);

    const merged = await adapter.downloadChunks(chunks, 'video/mp4');
    const mergedBytes = new Uint8Array(await merged.arrayBuffer());
    expect(mergedBytes.byteLength).toBe(size);
    expect(mergedBytes[0]).toBe(65);
    expect(mergedBytes[5 * 1024 * 1024]).toBe(66);
    expect(mergedBytes[10 * 1024 * 1024]).toBe(67);
  });

  it('retries on 429 retry_after and tolerates already-deleted messages', async () => {
    let calls = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith('/sendDocument')) {
        calls += 1;
        if (calls === 1) {
          return jsonResponse(
            { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 1 } },
            429
          );
        }
        return jsonResponse({
          ok: true,
          result: { message_id: 501, document: { file_id: 'f501', file_size: 4 } }
        });
      }
      if (url.endsWith('/deleteMessage')) {
        return jsonResponse(
          { ok: false, error_code: 400, description: 'Bad Request: message to delete not found' },
          400
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '-100123', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );

    const refs = await adapter.uploadBlob(new Blob(['test']), 'note.txt', 'text/plain');
    expect(refs).toHaveLength(1);
    expect(calls).toBe(2);

    await expect(adapter.deleteChunks(refs)).resolves.toBeUndefined();
  });

  it('verifies bot token without chatId and detects unique recent chats from getUpdates', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ ok: true, result: { id: 99, username: 'study_drive_bot', first_name: 'Study' } })
      )
      .mockResolvedValueOnce(
        jsonResponse({
          ok: true,
          result: [
            { update_id: 1, channel_post: { chat: { id: -100777888, title: 'My Private Cloud', type: 'channel' } } },
            { update_id: 2, channel_post: { chat: { id: -100777888, title: 'My Private Cloud', type: 'channel' } } },
            { update_id: 3, message: { chat: { id: 12345, username: 'alice', type: 'private' } } }
          ]
        })
      );

    const adapter = new TelegramBotAdapter(
      { botToken: '999:XYZ', chatId: '', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );

    const profile = await adapter.verifyBotToken();
    expect(profile).toEqual({ id: 99, username: '@study_drive_bot', firstName: 'Study' });

    const chats = await adapter.detectRecentChats();
    expect(chats).toHaveLength(2);
    expect(chats[0]).toEqual({
      id: '-100777888',
      title: 'My Private Cloud',
      type: 'channel',
      username: undefined
    });
    expect(chats[1]).toEqual({
      id: '12345',
      title: '@alice',
      type: 'private',
      username: '@alice'
    });
  });

  it('invokes globalThis.fetch without binding `this` to the adapter instance', async () => {
    const originalFetch = globalThis.fetch;
    let seenThis: unknown = 'unset';
    globalThis.fetch = function (this: unknown) {
      seenThis = this;
      return Promise.resolve(jsonResponse({ ok: true, result: { id: 7, username: 'bound_ok' } }));
    } as typeof fetch;

    try {
      const adapter = new TelegramBotAdapter({
        botToken: '123:BIND',
        chatId: '',
        chunkSizeMB: 18
      });
      const profile = await adapter.verifyBotToken();
      expect(profile.username).toBe('@bound_ok');
      expect(seenThis).toBe(globalThis);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('resolves accessible chat candidates and returns null on inaccessible chat', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          ok: true,
          result: { id: -1005917764703, title: 'My Private Cloud', type: 'channel' }
        })
      )
      .mockResolvedValueOnce(
        jsonResponse({ ok: false, error_code: 400, description: 'Bad Request: chat not found' }, 400)
      );

    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );

    const okChat = await adapter.tryResolveChat('-1005917764703');
    expect(okChat).toEqual({
      id: '-1005917764703',
      title: 'My Private Cloud',
      type: 'channel',
      username: undefined
    });

    const missing = await adapter.tryResolveChat('-5917764703');
    expect(missing).toBeNull();
  });

  it('extracts file_id from coerced non-document Telegram responses and disables content type detection', async () => {
    const seenDetectionFlags: Array<FormDataEntryValue | null> = [];
    const responses = [
      { message_id: 701, sticker: { file_id: 'sticker_file_1', file_size: 120 } },
      { message_id: 702, animation: { file_id: 'anim_file_2', file_size: 240 } },
      {
        message_id: 703,
        photo: [
          { file_id: 'photo_small', file_size: 50 },
          { file_id: 'photo_large', file_size: 500 }
        ]
      }
    ];
    let idx = 0;

    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const form = init?.body as FormData;
      seenDetectionFlags.push(form.get('disable_content_type_detection'));
      const payload = responses[idx++];
      return jsonResponse({ ok: true, result: payload });
    });

    const adapter = new TelegramBotAdapter(
      { botToken: '123:ABC', chatId: '-100123', chunkSizeMB: 18 },
      { fetchImpl: fetchMock }
    );

    const stickerRes = await adapter.uploadBlob(new Blob(['webp']), 'a.webp', 'image/webp');
    const animRes = await adapter.uploadBlob(new Blob(['gif']), 'b.gif', 'image/gif');
    const photoRes = await adapter.uploadBlob(new Blob(['jpg']), 'c.jpg', 'image/jpeg');

    expect(stickerRes[0].fileId).toBe('sticker_file_1');
    expect(animRes[0].fileId).toBe('anim_file_2');
    expect(photoRes[0].fileId).toBe('photo_large');
    expect(seenDetectionFlags).toEqual(['true', 'true', 'true']);
  });
});

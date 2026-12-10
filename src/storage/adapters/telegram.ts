import type { ChunkRef, TgConfig } from '../../shared/types';
import type { ConnectionInfo, StorageAdapter } from './types';

interface TgApiResponse<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: {
    retry_after?: number;
  };
}

interface TgUser {
  id: number;
  username?: string;
  first_name?: string;
}

interface TgChat {
  id: number;
  title?: string;
  username?: string;
  first_name?: string;
  type: string;
}

interface TgUpdate {
  update_id: number;
  message?: { chat: TgChat };
  channel_post?: { chat: TgChat };
  my_chat_member?: { chat: TgChat };
}

export interface BotProfile {
  id: number;
  username: string;
  firstName: string;
}

export interface DetectedChat {
  id: string;
  title: string;
  type: string;
  username?: string;
}

interface TgMediaRef {
  thumbnail?: { file_id: string };
  file_id: string;
  file_size?: number;
  file_name?: string;
}

interface TgMessage {
  message_id: number;
  document?: TgMediaRef;
  animation?: TgMediaRef;
  sticker?: TgMediaRef;
  video?: TgMediaRef;
  audio?: TgMediaRef;
  voice?: TgMediaRef;
  video_note?: TgMediaRef;
  photo?: TgMediaRef[];
}

export class TelegramRejected extends Error {}

export function extractMessageFileId(msg: TgMessage): string | null {
  if (msg.document?.file_id) return msg.document.file_id;
  if (msg.animation?.file_id) return msg.animation.file_id;
  if (msg.sticker?.file_id) return msg.sticker.file_id;
  if (msg.video?.file_id) return msg.video.file_id;
  if (msg.audio?.file_id) return msg.audio.file_id;
  if (msg.voice?.file_id) return msg.voice.file_id;
  if (msg.video_note?.file_id) return msg.video_note.file_id;
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest?.file_id) return largest.file_id;
  }
  return null;
}

interface TgFileInfo {
  file_id: string;
  file_path?: string;
  file_size?: number;
}

const DEFAULT_API_BASE = 'https://api.telegram.org';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TelegramBotAdapter implements StorageAdapter {
  readonly id = 'telegram' as const;
  readonly label = 'Telegram Bot Cloud';

  private readonly botToken: string;
  private readonly chatId: string;
  private readonly chunkSizeBytes: number;
  private readonly apiBase: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;

  constructor(
    config: Pick<TgConfig, 'botToken' | 'chatId' | 'chunkSizeMB'>,
    options?: {
      apiBase?: string;
      fetchImpl?: typeof fetch;
      maxRetries?: number;
    }
  ) {
    this.botToken = config.botToken.trim();
    this.chatId = config.chatId.trim();
    const mb = Math.min(19, Math.max(5, Number(config.chunkSizeMB || 18)));
    this.chunkSizeBytes = mb * 1024 * 1024;
    this.apiBase = (options?.apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
    this.fetchImpl =
      options?.fetchImpl || ((input, init) => globalThis.fetch(input, init));
    this.maxRetries = options?.maxRetries ?? 3;
  }

  private ensureToken(): void {
    if (!this.botToken) {
      throw new Error('请先填写 Telegram Bot Token');
    }
  }

  private ensureConfigured(): void {
    if (!this.botToken || !this.chatId) {
      throw new Error('请先在设置中配置 Telegram Bot Token 与频道 Chat ID');
    }
  }

  private endpoint(method: string): string {
    return `${this.apiBase}/bot${this.botToken}/${method}`;
  }

  private async requestApi<T>(
    method: string,
    init?: RequestInit,
    requireChat = true,
    timeoutMs = 12000
  ): Promise<T> {
    if (requireChat) {
      this.ensureConfigured();
    } else {
      this.ensureToken();
    }
    let attempt = 0;

    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      try {
        response = await this.fetchImpl(this.endpoint(method), {
          ...init,
          signal: init?.signal ?? controller.signal
        });
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('连接 Telegram API 超时，请确认当前网络或代理可访问 api.telegram.org');
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
      const data = (await response.json()) as TgApiResponse<T>;

      if (response.ok && data.ok && data.result !== undefined) {
        return data.result;
      }

      const isRateLimited = response.status === 429 || data.error_code === 429;
      if (isRateLimited && attempt < this.maxRetries) {
        const retrySec = Math.min(30, Math.max(1, data.parameters?.retry_after ?? 2));
        attempt += 1;
        await sleep(retrySec * 1000);
        continue;
      }

      if(data.ok===false && data.error_code && data.error_code<500) throw new TelegramRejected(data.description || 'Telegram 拒绝请求');
      throw new Error(
        data.description || `Telegram API 请求失败 (${response.status} ${method})`
      );
    }
  }

  async verifyBotToken(): Promise<BotProfile> {
    const me = await this.requestApi<TgUser>('getMe', undefined, false);
    return {
      id: me.id,
      username: me.username ? `@${me.username}` : me.first_name || String(me.id),
      firstName: me.first_name || me.username || String(me.id)
    };
  }

  async detectRecentChats(): Promise<DetectedChat[]> {
    const updates = await this.requestApi<TgUpdate[]>(
      'getUpdates?limit=30&allowed_updates=%5B%22message%22%2C%22channel_post%22%2C%22my_chat_member%22%5D',
      undefined,
      false
    );
    const map = new Map<string, DetectedChat>();
    for (const u of updates) {
      const chat = u.channel_post?.chat || u.my_chat_member?.chat || u.message?.chat;
      if (!chat) continue;
      const id = String(chat.id);
      if (map.has(id)) continue;
      map.set(id, {
        id,
        title:
          chat.title ||
          (chat.username ? `@${chat.username}` : chat.first_name || `Chat ${chat.id}`),
        type: chat.type,
        username: chat.username ? `@${chat.username}` : undefined
      });
    }
    return Array.from(map.values());
  }

  async tryResolveChat(candidateId: string): Promise<DetectedChat | null> {
    const trimmed = candidateId.trim();
    if (!trimmed) return null;
    try {
      const chat = await this.requestApi<TgChat>(
        `getChat?chat_id=${encodeURIComponent(trimmed)}`,
        undefined,
        false,
        8000
      );
      return {
        id: String(chat.id),
        title:
          chat.title ||
          (chat.username ? `@${chat.username}` : chat.first_name || `Chat ${chat.id}`),
        type: chat.type,
        username: chat.username ? `@${chat.username}` : undefined
      };
    } catch {
      return null;
    }
  }

  async testConnection(): Promise<ConnectionInfo> {
    this.ensureConfigured();
    const me = await this.requestApi<TgUser>('getMe');
    const chatQuery = encodeURIComponent(this.chatId);
    const chat = await this.requestApi<TgChat>(`getChat?chat_id=${chatQuery}`);
    return {
      ok: true,
      botUsername: me.username ? `@${me.username}` : me.first_name || String(me.id),
      chatTitle: chat.title || (chat.username ? `@${chat.username}` : chat.first_name || String(chat.id))
    };
  }

  async uploadBlob(
    blob: Blob,
    filename: string,
    _mimeType: string,
    onProgress?: (percent: number, detail?: string) => void,
    checkpoint?: { confirmed: ChunkRef[]; before(index: number): Promise<void>; after(ref: ChunkRef, thumb?: string): Promise<void>; thumbnail?: Blob }
  ): Promise<ChunkRef[]> {
    this.ensureConfigured();
    const totalSize = blob.size;
    const totalChunks = Math.max(1, Math.ceil(totalSize / this.chunkSizeBytes));
    const chunks: ChunkRef[] = [...(checkpoint?.confirmed ?? [])];

    for (let index = chunks.length; index < totalChunks; index += 1) {
      const start = index * this.chunkSizeBytes;
      const end = Math.min(totalSize, start + this.chunkSizeBytes);
      const sliceBlob = totalChunks === 1 ? blob : blob.slice(start, end);
      const partName =
        totalChunks === 1
          ? filename
          : `${filename}.part${String(index + 1).padStart(3, '0')}`;

      onProgress?.(
        Math.round((index / totalChunks) * 100),
        `分片 ${index + 1}/${totalChunks}`
      );

      const form = new FormData();
      form.append('chat_id', this.chatId);
      form.append('disable_notification', 'true');
      form.append('disable_content_type_detection', 'true');
      // Always upload as octet-stream File so Telegram preserves original file without photo/video re-compression
      const filePart = new File([sliceBlob], partName, { type: 'application/octet-stream' });
      form.append('document', filePart);
      if (totalChunks > 1) {
        form.append('caption', `${filename} [${index + 1}/${totalChunks}]`);
      }

      if (index === 0 && checkpoint?.thumbnail) form.append('thumbnail', checkpoint.thumbnail, 'cover.jpg');
      await checkpoint?.before(index);
      const msg = await this.requestApi<TgMessage>(
        'sendDocument',
        {
          method: 'POST',
          body: form
        },
        true,
        60000
      );

      const fileId = extractMessageFileId(msg);
      if (!fileId) {
        throw new Error(`Telegram 未返回分片 ${index + 1} 的 file_id`);
      }

      const ref = {
        index,
        fileId,
        messageId: msg.message_id,
        size: sliceBlob.size
      };
      await checkpoint?.after(ref, (msg.document ?? msg.video ?? msg.animation)?.thumbnail?.file_id);
      chunks.push(ref);

      onProgress?.(
        Math.round(((index + 1) / totalChunks) * 100),
        `分片 ${index + 1}/${totalChunks}`
      );
    }

    return chunks;
  }

  async downloadChunks(
    chunks: ChunkRef[],
    mimeType: string,
    onProgress?: (percent: number, detail?: string) => void
  ): Promise<Blob> {
    this.ensureConfigured();
    if (!chunks.length) {
      throw new Error('文件没有可用的分片引用');
    }

    const ordered = [...chunks].sort((a, b) => a.index - b.index);
    const parts: ArrayBuffer[] = [];

    for (let i = 0; i < ordered.length; i += 1) {
      const chunk = ordered[i];
      onProgress?.(
        Math.round((i / ordered.length) * 100),
        `拉取分片 ${i + 1}/${ordered.length}`
      );

      const fileInfo = await this.requestApi<TgFileInfo>(
        `getFile?file_id=${encodeURIComponent(chunk.fileId)}`
      );
      if (!fileInfo.file_path) {
        throw new Error(`分片 ${i + 1} 缺少 file_path`);
      }

      const fileUrl = `${this.apiBase}/file/bot${this.botToken}/${fileInfo.file_path}`;
      const res = await this.fetchImpl(fileUrl);
      if (!res.ok) {
        throw new Error(`下载分片 ${i + 1} 失败 (${res.status})`);
      }
      parts.push(await res.arrayBuffer());

      onProgress?.(
        Math.round(((i + 1) / ordered.length) * 100),
        `拉取分片 ${i + 1}/${ordered.length}`
      );
    }

    return new Blob(parts, { type: mimeType || 'application/octet-stream' });
  }

  async deleteChunks(chunks: ChunkRef[]): Promise<void> {
    this.ensureConfigured();
    for (const { messageId } of chunks) {
      try {
        const deleted = await this.requestApi<boolean>('deleteMessage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: this.chatId, message_id: messageId })
        });
        if (!deleted) throw new Error('Telegram 未确认删除');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (/message to delete not found/i.test(message)) continue;
        if (/message can(?:not|'t) be deleted/i.test(message)) {
          throw new Error('Telegram 拒绝删除频道消息。消息超出 48 小时或机器人无删除权限时，请在频道中手动删除。');
        }
        throw err;
      }
    }
  }

  async syncIndexToTelegram(snapshotJson: string): Promise<{ fileId: string; messageId: number }> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const blob = new Blob([snapshotJson], { type: 'application/json' });
    const refs = await this.uploadBlob(
      blob,
      `tg-cloud-index-${stamp}.json`,
      'application/json'
    );
    if (refs.length===1) return {fileId:refs[0].fileId,messageId:refs[0].messageId};
    const manifest=new Blob([JSON.stringify({format:'tg-cloud-index-parts-v1',parts:refs})],{type:'application/json'});
    if(manifest.size>this.chunkSizeBytes) throw Error('索引分片清单超出单片容量');
    const [head]=await this.uploadBlob(manifest,'tg-cloud-index-parts.json','application/json');
    return {fileId:head.fileId,messageId:head.messageId};
  }

  async restoreIndexFromTelegram(fileId: string): Promise<string> {
    const blob = await this.downloadChunks(
      [{ index: 0, fileId, messageId: 0, size: 0 }],
      'application/json'
    );
    const text=await blob.text();
    const manifest=JSON.parse(text);
    if(manifest?.format==='tg-cloud-index-parts-v1' && Array.isArray(manifest.parts))
      return (await this.downloadChunks(manifest.parts,'application/json')).text();
    return text;
  }
}

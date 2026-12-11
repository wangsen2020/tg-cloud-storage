export type FileCategory = 'image' | 'video' | 'document' | 'audio' | 'other';
export type FileStatus = 'active' | 'trashed';
export type StorageProviderId = 'telegram' | 'google-drive' | 'onedrive' | 'cloudflare-r2' | 'webdav';

export interface CloudAccountRecord {
  id: string;
  provider: StorageProviderId;
  displayName: string;
  enabled: boolean;
  status: 'connected' | 'unconfigured' | 'planned';
  credentials?: Record<string, string>;
  quotaText?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChunkRef {
  index: number;
  fileId: string;
  messageId: number;
  size: number;
}

export interface CloudFileRecord {
  id?: number;
  folderId: number;
  name: string;
  mimeType: string;
  size: number;
  category: FileCategory;
  status: FileStatus;
  provider: StorageProviderId;
  accountId?: string;
  chunks: ChunkRef[];
  thumbFileId?: string;
  coverMessageId?: number;
  transferKey?: string;
  quality?: string;
  sourceUrl?: string;
  pageTitle?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number;
}

export interface CloudFolderRecord {
  id?: number;
  parentId: number;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface SniffedResource {
  id: string;
  url: string;
  filename: string;
  category: FileCategory;
  mimeType: string;
  width?: number;
  height?: number;
  size?: number;
  source: 'dom' | 'network';
  pageUrl?: string;
  pageTitle?: string;
}

export interface TgConfig {
  botToken: string;
  chatId: string;
  chunkSizeMB: number;
  defaultFolderId: number;
  accountName?: string;
  lastSyncAt?: number;
  lastSyncFileId?: string;
}

export interface TransferTask {
  id: string;
  kind: 'upload' | 'download';
  name: string;
  progress: number;
  status: 'running' | 'done' | 'error';
  detail?: string;
  error?: string;
  updatedAt: number;
}

export interface SummaryStats {
  all: number;
  image: number;
  video: number;
  document: number;
  audio: number;
  other: number;
  trash: number;
  totalBytes: number;
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif', 'heic']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'flv', 'm4v', 'm3u8', 'ts']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus']);
const DOC_EXTS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'md',
  'csv',
  'json',
  'epub',
  'zip',
  'rar',
  '7z',
  'tar',
  'gz'
]);

export function getFileExtension(filename: string): string {
  const clean = filename.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toLowerCase();
}

export function inferCategory(filename: string, mimeType = ''): FileCategory {
  const mime = mimeType.toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('spreadsheet') ||
    mime.includes('powerpoint') ||
    mime.includes('presentation') ||
    mime.startsWith('text/') ||
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('epub')
  ) {
    return 'document';
  }

  const ext = getFileExtension(filename);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  if (DOC_EXTS.has(ext)) return 'document';
  return 'other';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}

export function formatDateTime(ts: number): string {
  if (!ts) return '-';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/json': 'json'
};

export function extractFilenameFromUrl(
  rawUrl: string,
  contentDisposition?: string | null,
  mimeType?: string
): string {
  if (contentDisposition) {
    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      } catch {
        // fallback below
      }
    }
    const normalMatch = /filename=([^;]+)/i.exec(contentDisposition);
    if (normalMatch?.[1]) {
      const cleaned = normalMatch[1].trim().replace(/^["']|["']$/g, '');
      if (cleaned) return cleaned;
    }
  }

  let base = '';
  try {
    const u = new URL(rawUrl);
    const segments = u.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1] || '';
    base = decodeURIComponent(last).replace(/[<>:"/\\|?*]+/g, '_');
  } catch {
    base = '';
  }

  if (!base || base === '/') {
    base = `resource_${Date.now()}`;
  }

  if (!getFileExtension(base) && mimeType) {
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    const ext = MIME_TO_EXT[cleanMime];
    if (ext) {
      base = `${base}.${ext}`;
    }
  }

  return base.slice(0, 140);
}

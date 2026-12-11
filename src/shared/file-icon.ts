import type { FileCategory } from './types';

export type IconKind = 'folder' | 'all' | 'trash' | FileCategory;

export type FileIconVariant =
  | 'folder'
  | 'all'
  | 'trash'
  | 'image'
  | 'video'
  | 'audio'
  | 'word'
  | 'excel'
  | 'pdf'
  | 'markdown'
  | 'text'
  | 'ppt'
  | 'archive'
  | 'document'
  | 'other';

export function resolveFileIconVariant(
  kind: IconKind,
  filename = '',
  mimeType = ''
): FileIconVariant {
  if (kind !== 'document' && kind !== 'other') {
    return kind;
  }
  const name = filename.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (/\.(xlsx|xls|csv)$/i.test(name) || mime.includes('spreadsheet') || mime.includes('ms-excel') || mime === 'text/csv') {
    return 'excel';
  }
  if (/\.(docx|doc)$/i.test(name) || mime.includes('wordprocessingml') || mime === 'application/msword') {
    return 'word';
  }
  if (name.endsWith('.pdf') || mime.includes('pdf')) {
    return 'pdf';
  }
  if (/\.(md|markdown)$/i.test(name) || mime === 'text/markdown') {
    return 'markdown';
  }
  if (/\.(pptx|ppt)$/i.test(name) || mime.includes('presentation') || mime.includes('powerpoint')) {
    return 'ppt';
  }
  if (/\.(zip|rar|7z|tar|gz)$/i.test(name) || mime.includes('zip') || mime.includes('compressed') || mime.includes('rar')) {
    return 'archive';
  }
  if (
    /\.(txt|log|json|xml|yaml|yml|ini|conf)$/i.test(name) ||
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml')
  ) {
    return 'text';
  }
  return kind;
}

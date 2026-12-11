import { marked } from 'marked';
import DOMPurify from 'dompurify';

export function renderSafeMarkdown(markdown: string): string {
  const rawHtml = marked.parse(markdown || '', {
    gfm: true,
    breaks: true,
    async: false
  }) as string;

  if (DOMPurify.isSupported) {
    return DOMPurify.sanitize(rawHtml, {
      ADD_ATTR: ['target', 'rel']
    });
  }

  return rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '');
}

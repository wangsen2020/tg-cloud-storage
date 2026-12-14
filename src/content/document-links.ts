import { contentText as t } from '../shared/i18n/content';
import { getFileExtension } from '../shared/types';

const documentExtensions = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z',
  'tar', 'gz', 'txt', 'md', 'csv', 'epub'
]);

export function isDocumentUrl(url: string): boolean {
  return documentExtensions.has(getFileExtension(url));
}

function directLink(link: HTMLAnchorElement): string | undefined {
  if (!link.getAttribute('href')?.trim() || link.isContentEditable) return;
  try {
    const url = new URL(link.href);
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password && isDocumentUrl(url.href)) {
      url.hash = '';
      return url.href;
    }
  } catch { /* Ignore malformed links. */ }
}

const marker = 'data-tg-cloud-document-save';
const buttonMarkup = (icon: string) => `<style>
  :host{all:initial;display:inline-block;vertical-align:middle;margin-inline:5px}
  button{position:relative;box-sizing:border-box;width:28px;height:28px;display:grid;place-items:center;padding:0;border:1px solid #cbd5e1;border-radius:7px;background:#fff;color:#075985;cursor:pointer;touch-action:manipulation}
  button:hover{background:#e0f2fe}
  button:focus-visible{outline:2px solid #0284c7;outline-offset:2px}
  button[aria-disabled=true]{cursor:wait}
  .tip{visibility:hidden;pointer-events:none;z-index:1;position:absolute;top:calc(100% + 5px);inset-inline-end:0;width:max-content;max-width:calc(100vw - 20px);padding:5px 10px;border-radius:6px;background:#0f172a;color:#fff;font:13px/1.45 system-ui}
  button:is(:hover,:focus-visible) .tip{visibility:visible}
  @media(pointer:coarse){button{width:44px;height:44px}}
</style><button type="button" aria-label="${t.saveToDrive}">${icon}<span class="tip" aria-hidden="true">${t.saveToDrive}</span></button>`;

export function mountDocumentLinks(
  mediaHost: HTMLElement,
  icon: string,
  save: (url: string, update: (busy: boolean) => void) => Promise<void>
) {
  document.querySelectorAll(`[${marker}]`).forEach(element => element.remove());
  const controls = new WeakMap<HTMLAnchorElement, HTMLElement>();
  const owners = new WeakMap<Node, HTMLAnchorElement>();
  const markup = buttonMarkup(icon);

  function sync(link: HTMLAnchorElement) {
    const control = controls.get(link);
    if (!link.isConnected || !directLink(link)) {
      control?.remove();
      return;
    }
    if (control?.isConnected && link.nextElementSibling === control) return;
    if (control) {
      link.after(control);
      return;
    }
    const badge = document.createElement('span');
    badge.setAttribute(marker, '');
    badge.lang = mediaHost.lang;
    const shadow = badge.attachShadow({ mode: 'open' });
    shadow.innerHTML = markup;
    const button = shadow.querySelector('button')!;
    button.addEventListener('click', event => {
      if (!event.isTrusted) return;
      event.preventDefault();
      event.stopPropagation();
      const url = link.isConnected && directLink(link);
      if (!url || button.getAttribute('aria-disabled') === 'true') return;
      void save(url, busy => {
        button.setAttribute('aria-disabled', String(busy));
        button.querySelector('.tip')!.textContent = busy ? t.uploading : t.saveToDrive;
      });
    });
    controls.set(link, badge);
    owners.set(badge, link);
    link.after(badge);
  }

  function collect(node: Node, links: Set<HTMLAnchorElement>) {
    if (!(node instanceof Element) || node.hasAttribute(marker)) return;
    if (node instanceof HTMLAnchorElement) links.add(node);
    node.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(link => links.add(link));
  }

  const observer = new MutationObserver(records => {
    if (!mediaHost.isConnected) {
      if (!chrome.runtime.id || document.getElementById(mediaHost.id)) {
        observer.disconnect();
        return;
      }
      document.documentElement.append(mediaHost);
    }
    const links = new Set<HTMLAnchorElement>();
    for (const record of records) {
      if (record.type === 'attributes' && record.target instanceof HTMLAnchorElement) {
        links.add(record.target);
      }
      record.addedNodes.forEach(node => collect(node, links));
      record.removedNodes.forEach(node => {
        const owner = owners.get(node);
        if (owner) links.add(owner);
        else collect(node, links);
      });
    }
    links.forEach(sync);
  });
  function start() {
    if (!chrome.runtime.id) return;
    if (!mediaHost.isConnected) document.documentElement.append(mediaHost);
    document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(sync);
    observer.observe(document.documentElement, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['href']
    });
  }
  // Let the site's initial client render attach its own link controls first.
  setTimeout(start, 350);
}

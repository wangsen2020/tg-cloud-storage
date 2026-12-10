import type { TgConfig } from '../shared/types';

const CONFIG_KEY = 'tg_cloud_config_v1';
const CONFIG_EVENT = 'tg-cloud-config-changed';

export const DEFAULT_CONFIG: TgConfig = {
  botToken: '',
  chatId: '',
  chunkSizeMB: 18,
  defaultFolderId: 0
};

function sanitizeConfig(raw: Partial<TgConfig> | null | undefined): TgConfig {
  const chunkRaw = Number(raw?.chunkSizeMB ?? DEFAULT_CONFIG.chunkSizeMB);
  const chunkSizeMB = Number.isFinite(chunkRaw) ? Math.min(19, Math.max(5, Math.round(chunkRaw))) : 18;
  const folderRaw = Number(raw?.defaultFolderId ?? 0);
  return {
    botToken: String(raw?.botToken ?? '').trim(),
    chatId: String(raw?.chatId ?? '').trim(),
    chunkSizeMB,
    defaultFolderId: Number.isFinite(folderRaw) && folderRaw >= 0 ? folderRaw : 0,
    lastSyncAt: raw?.lastSyncAt,
    lastSyncFileId: raw?.lastSyncFileId
  };
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getConfig(): Promise<TgConfig> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(CONFIG_KEY);
    return sanitizeConfig(result[CONFIG_KEY] as Partial<TgConfig> | undefined);
  }
  try {
    const raw = globalThis.localStorage?.getItem(CONFIG_KEY);
    return raw ? sanitizeConfig(JSON.parse(raw) as Partial<TgConfig>) : { ...DEFAULT_CONFIG };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function saveConfig(partial: Partial<TgConfig>): Promise<TgConfig> {
  const current = await getConfig();
  const next = sanitizeConfig({ ...current, ...partial });
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [CONFIG_KEY]: next });
  } else {
    try {
      globalThis.localStorage?.setItem(CONFIG_KEY, JSON.stringify(next));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CONFIG_EVENT, { detail: next }));
      }
    } catch {
      // ignore storage quota errors in fallback mode
    }
  }
  return next;
}

export function subscribeConfig(listener: (config: TgConfig) => void): () => void {
  if (hasChromeStorage() && chrome.storage.onChanged) {
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName === 'local' && changes[CONFIG_KEY]) {
        listener(sanitizeConfig(changes[CONFIG_KEY].newValue as Partial<TgConfig>));
      }
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }

  if (typeof window !== 'undefined') {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<TgConfig>;
      if (custom.detail) listener(sanitizeConfig(custom.detail));
    };
    window.addEventListener(CONFIG_EVENT, handler);
    return () => window.removeEventListener(CONFIG_EVENT, handler);
  }

  return () => {};
}

export interface AppLogEntry {
  id: string;
  ts: number;
  level: 'info' | 'warn' | 'error';
  action: string;
  detail: string;
}

export const MAX_LOG_ENTRIES = 5000;
const EXEC_LOG_KEY = 'tg_cloud_exec_logs_v1';
const ERROR_LOG_KEY = 'tg_cloud_error_logs_v1';

async function readList(key: string): Promise<AppLogEntry[]> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const res = await chrome.storage.local.get(key);
      if (Array.isArray(res[key])) return res[key] as AppLogEntry[];
    }
  } catch {
    // Fallback below.
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as AppLogEntry[];
    } catch {
      return [];
    }
  }
  return [];
}

async function writeList(key: string, entries: AppLogEntry[]): Promise<void> {
  const trimmed =
    entries.length > MAX_LOG_ENTRIES
      ? entries.slice(entries.length - MAX_LOG_ENTRIES)
      : entries;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(trimmed));
    }
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [key]: trimmed });
    }
  } catch {
    // Ignore storage quota issues.
  }
}

export async function appendLog(
  kind: 'exec' | 'error',
  level: AppLogEntry['level'],
  action: string,
  detail: string
): Promise<void> {
  const key = kind === 'error' ? ERROR_LOG_KEY : EXEC_LOG_KEY;
  const list = await readList(key);
  list.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    level,
    action,
    detail
  });
  await writeList(key, list);
}

export async function getLogs(kind: 'exec' | 'error'): Promise<AppLogEntry[]> {
  const key = kind === 'error' ? ERROR_LOG_KEY : EXEC_LOG_KEY;
  const list = await readList(key);
  return [...list].reverse();
}

export async function clearLogs(kind: 'exec' | 'error'): Promise<void> {
  const key = kind === 'error' ? ERROR_LOG_KEY : EXEC_LOG_KEY;
  await writeList(key, []);
}

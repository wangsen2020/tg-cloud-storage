import type { SniffedResource, TransferTask } from './types';
import type { AutoSetupPayload, AutoSetupResult } from '../content/tg-web-automator';

export interface UploadResourcePayload {
  url: string;
  filename?: string;
  mimeType?: string;
  folderId?: number;
  pageTitle?: string;
  expectedDocument?: boolean;
  inlineMedia?: string;
  telegramStream?: boolean;
}

export interface TgWebLoginStatus {
  state: 'logged_in' | 'not_logged_in' | 'no_tab' | 'need_refresh';
  tabId?: number;
  url?: string;
}

export type RuntimeRequest =
  | { type: 'SNIFF_PAGE_RESOURCES' }
  | { type: 'CHECK_TG_WEB_STATUS' }
  | { type: 'CHECK_TG_WEB_LOGIN' }
  | { type: 'GET_TG_WEB_CHAT_CANDIDATES' }
  | { type: 'RUN_TG_WEB_AUTO_SETUP'; payload: AutoSetupPayload }
  | { type: 'AUTO_SETUP_TG_WEB'; payload: AutoSetupPayload }
  | { type: 'GET_TAB_SNIFFED_RESOURCES'; tabId: number }
  | { type: 'UPLOAD_URL_TO_TG'; payload: UploadResourcePayload }
  | { type: 'BATCH_UPLOAD_URLS_TO_TG'; payload: { items: UploadResourcePayload[]; folderId?: number } };

export type { AutoSetupPayload, AutoSetupResult };

export type RuntimeResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface SniffResourcesResult {
  resources: SniffedResource[];
  domWarning?: string;
}

export interface TransferBroadcastMessage {
  type: 'TRANSFER_TASK_UPDATE';
  task: TransferTask;
}

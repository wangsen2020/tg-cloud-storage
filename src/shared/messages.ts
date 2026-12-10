import type { SniffedResource, TransferTask } from './types';

export interface UploadResourcePayload {
  url: string;
  filename?: string;
  mimeType?: string;
  folderId?: number;
  pageTitle?: string;
}

export type RuntimeRequest =
  | { type: 'SNIFF_PAGE_RESOURCES' }
  | { type: 'GET_TAB_SNIFFED_RESOURCES'; tabId: number }
  | { type: 'UPLOAD_URL_TO_TG'; payload: UploadResourcePayload }
  | { type: 'BATCH_UPLOAD_URLS_TO_TG'; payload: { items: UploadResourcePayload[]; folderId?: number } };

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

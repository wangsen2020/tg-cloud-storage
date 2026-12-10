import type { ChunkRef, StorageProviderId } from '../../shared/types';

export interface ConnectionInfo {
  ok: boolean;
  botUsername: string;
  chatTitle: string;
}

export interface StorageAdapter {
  readonly id: StorageProviderId;
  readonly label: string;
  testConnection(): Promise<ConnectionInfo>;
  uploadBlob(
    blob: Blob,
    filename: string,
    mimeType: string,
    onProgress?: (percent: number, detail?: string) => void
  ): Promise<ChunkRef[]>;
  downloadChunks(
    chunks: ChunkRef[],
    mimeType: string,
    onProgress?: (percent: number, detail?: string) => void
  ): Promise<Blob>;
  deleteChunks(chunks: ChunkRef[]): Promise<void>;
}

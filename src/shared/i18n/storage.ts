import { format } from './locale';
import { storageMessages } from './messages/storage';

const messages = storageMessages;
export const storageText = {
  ...messages,
  folderExists: (name: string) => format(messages.folderExists, { name }),
  duplicate: (name: string) => format(messages.duplicate, { name }),
  sourceFailed: (status: number) => format(messages.sourceFailed, { status }),
  apiFailed: (status: number, method: string) => format(messages.apiFailed, { status, method }),
  part: (current: number, total: number) => format(messages.part, { current, total }),
  missingId: (part: number) => format(messages.missingId, { part }),
  downloading: (current: number, total: number) => format(messages.downloading, { current, total }),
  missingPath: (part: number) => format(messages.missingPath, { part }),
  downloadFailed: (part: number, status: number) => format(messages.downloadFailed, { part, status }),
};

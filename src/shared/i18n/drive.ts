import { format } from './locale';
import { uiMessages } from './messages/ui';

const messages = uiMessages.drive;
export const driveText = {
  ...messages,
  uploadComplete: (count: number) => format(messages.uploadComplete, { count }),
  moved: (count: number) => format(messages.moved, { count }),
  fetchFailed: (status: number) => format(messages.fetchFailed, { status }),
  fetchTip: (message: string) => format(messages.fetchTip, { message }),
  folderCreated: (name: string) => format(messages.folderCreated, { name }),
  renamed: (name: string) => format(messages.renamed, { name }),
  confirmDeleteFolder: (name: string) => format(messages.confirmDeleteFolder, { name }),
  folderDeleted: (name: string) => format(messages.folderDeleted, { name }),
  restoreSelected: (count: number) => format(messages.restoreSelected, { count }),
  moveSelected: (count: number) => format(messages.moveSelected, { count }),
  trashSelected: (count: number) => format(messages.trashSelected, { count }),
  saved: (name: string) => format(messages.saved, { name }),
  confirmPurge: (name: string) => format(messages.confirmPurge, { name }),
  purged: (name: string) => format(messages.purged, { name }),
  partialDelete: (deleted: number, remaining: number, message: string) => format(messages.partialDelete, { deleted, remaining, message }),
  emptied: (count: number) => format(messages.emptied, { count }),
  backupPartial: (message: string) => format(messages.backupPartial, { message }),
  imported: (folders: number, files: number) => format(messages.imported, { folders, files }),
  indexed: (count: number, size: string) => format(messages.indexed, { count, size }),
  searchResults: (query: string) => format(messages.searchResults, { query }),
  total: (count: number) => format(messages.total, { count }),
  selected: (count: number) => format(messages.selected, { count }),
  parts: (count: number) => format(messages.parts, { count }),
};

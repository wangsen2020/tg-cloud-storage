import { format } from './locale';
import { uiMessages } from './messages/ui';

const messages = uiMessages.popup;
export const popupText = {
  ...messages,
  all: (count: number) => format(messages.all, { count }),
  images: (count: number) => format(messages.images, { count }),
  videos: (count: number) => format(messages.videos, { count }),
  documents: (count: number) => format(messages.documents, { count }),
  uploadSelected: (count: number) => format(messages.uploadSelected, { count }),
};

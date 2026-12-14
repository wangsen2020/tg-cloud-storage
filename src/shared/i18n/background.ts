import { format } from './locale';
import { backgroundMessages } from './messages/background';

const messages = backgroundMessages;
export const backgroundText = {
  ...messages,
  reading: (percent: number) => format(messages.reading, { percent }),
  fetchFailed: (status: number) => format(messages.fetchFailed, { status }),
  uploaded: (count: number) => format(messages.uploaded, { count }),
  saved: (name: string) => format(messages.saved, { name }),
};

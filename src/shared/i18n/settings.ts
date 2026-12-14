import { format } from './locale';
import { uiMessages } from './messages/ui';

const messages = uiMessages.settings;
export const settingsText = {
  ...messages,
  activityHelp: (limit: number) => format(messages.activityHelp, { limit }),
  errorsHelp: (limit: number) => format(messages.errorsHelp, { limit }),
  historyHelp: (version: string) => format(messages.historyHelp, { version }),
  connected: (bot: string, channel: string) => format(messages.connected, { bot, channel }),
  planned: (name: string, provider: string) => format(messages.planned, { name, provider }),
  itemCount: (count: number) => format(messages.itemCount, { count }),
  logCount: (count: number, limit: number) => format(messages.logCount, { count, limit }),
};

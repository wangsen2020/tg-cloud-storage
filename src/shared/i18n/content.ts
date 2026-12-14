import { format } from './locale';
import { contentMessages } from './messages/content';

const messages = contentMessages;
export const contentText = {
  ...messages,
  creatingBot: (name: string, username: string) => format(messages.creatingBot, { name, username }),
  creatingChannel: (name: string) => format(messages.creatingChannel, { name }),
  addingAdmin: (bot: string) => format(messages.addingAdmin, { bot }),
  noBot: (query: string) => format(messages.noBot, { query }),
  connected: (bot: string, channel: string) => format(messages.connected, { bot, channel }),
  manual: (message: string) => format(messages.manual, { message }),
};

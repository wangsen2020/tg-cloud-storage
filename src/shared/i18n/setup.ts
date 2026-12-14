import { format } from './locale';
import { uiMessages } from './messages/ui';

const messages = uiMessages.setup;
export const setupText = {
  ...messages,
  autoDone: (channel: string, bot: string) => format(messages.autoDone, { channel, bot }),
  adminTip: (bot: string) => format(messages.adminTip, { bot }),
  noAccess: (id: string, tip: string) => format(messages.noAccess, { id, tip }),
  connected: (bot: string, channel: string) => format(messages.connected, { bot, channel }),
};

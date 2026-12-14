import { format } from './locale';
import { uiMessages } from './messages/ui';

const messages = uiMessages.editor;
export const editorText = {
  ...messages,
  viewNamedScreenshot: (title: string) => format(messages.viewNamedScreenshot, { title }),
  selected: (count: number) => format(messages.selected, { count }),
  connected: (bot: string, channel: string) => format(messages.connected, { bot, channel }),
  characters: (count: number) => format(messages.characters, { count }),
};

import { db } from './db';
import { videoFrame } from './frame';
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (msg.type !== 'tgcloud:frame' || sender.id !== chrome.runtime.id) return;
  (async () => {
    const source = await db.sources.get(msg.id);
    if (!source) return false;
    await db.sources.put({
      id: msg.id + '/thumb',
      blob: await videoFrame(source.blob)
    });
    return true;
  })().then(respond, () => respond(false));
  return true;
});

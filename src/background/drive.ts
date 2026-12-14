import { backgroundText as t } from '../shared/i18n/background';
import { db } from '../storage/db';
import { runUpload, stageUpload } from '../storage/uploads';
import { getConfig } from '../storage/config';
import { APP_VERSION } from '../shared/version';
import type { TransferTask } from '../shared/types';

const xdownIds = new Set([
  'honcfokhpcchcffjhaahkcjiifkidolm',
  'adokilhlokjpbkaldcogplkbhkffglgh'
]);
const mediaUrl = (raw: unknown, host: string) => {
  if (typeof raw !== 'string') throw Error(t.invalidUrl);
  const url = new URL(raw);
  if (url.origin !== 'https://' + host || url.username || url.password)
    throw Error(t.unsupported);
  return url.href;
};
export function connectDrive(update: (task: TransferTask) => void) {
  const running = new Set<string>();
  async function start(id: string) {
    if (running.has(id)) return;
    running.add(id);
    try {
      const job = await db.jobs.get(id);
      if (!job) return;
      const report = (
        status: TransferTask['status'],
        progress: number,
        detail?: string,
        error?: string
      ) =>
        update({
          kind: 'upload',
          id,
          name: job.name,
          status,
          progress,
          detail,
          error,
          updatedAt: Date.now()
        });
      let percent = 0;
      try {
        report('running', 0, t.preparing);
        await runUpload(id, (p, d) => {
          percent = p;
          report('running', p, d);
        });
        report('done', 100, t.savedToDrive);
      } catch (e) {
        report(
          'error',
          percent,
          undefined,
          e instanceof Error ? e.message : t.uploadFailed
        );
      }
    } finally {
      running.delete(id);
    }
  }
  chrome.runtime.onMessageExternal.addListener((msg, sender, respond) => {
    if (!xdownIds.has(sender.id || '')) return;
    if (msg?.type === 'tgcloud:ping') {
      getConfig().then(
        (c) =>
          respond({
            ok: true,
            version: APP_VERSION,
            configured: !!(c.chatId && c.botToken)
          }),
        () => respond({ ok: false })
      );
      return true;
    }
    if (msg?.type !== 'tgcloud:save-video') return;
    (async () => {
      if (
        typeof msg.requestId !== 'string' ||
        !msg.requestId.length ||
        msg.requestId.length > 512
      )
        throw Error(t.invalidTask);
      const config = await getConfig();
      const id = 'xdown:' + config.chatId + ':' + msg.requestId;
      const status = await stageUpload({
        id,
        name: String(msg.filename || 'video.mp4').slice(0, 255),
        mime: 'video/mp4',
        url: mediaUrl(msg.url, 'video.twimg.com'),
        sourceUrl: msg.tweetUrl,
        folderId: config.defaultFolderId,
        poster: msg.poster ? mediaUrl(msg.poster, 'pbs.twimg.com') : undefined,
        quality: String(msg.quality || '')
      });
      respond({ ok: true, status, taskId: id });
      if (status !== 'done') void start(id);
    })().catch((e) => respond({ ok: false, error: e.message }));
    return true;
  });
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (
      msg?.type !== 'tgcloud:resume' ||
      sender.url?.split('?')[0] !== chrome.runtime.getURL('options.html')
    )
      return;
    db.jobs.update(msg.id, { paused: false }).then(() => {
      void start(msg.id);
      respond({ ok: true });
    });
    return true;
  });
  void db.jobs.toArray().then((jobs) => {
    for (const job of jobs)
      if (!job.paused && job.sending === null) void start(job.id);
  });
}

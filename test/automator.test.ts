import { describe, expect, it } from 'vitest';
import {
  extractBotTokenFromText,
  parseChannelCandidatesFromHash,
  setContentEditableText
} from '../src/content/tg-web-automator';

describe('tg-web-automator helpers', () => {
  it('extracts BotFather HTTP API token from reply text', () => {
    const reply = `Done! Congratulations on your new bot. You will find it at t.me/tgvault_9f4k_bot.
Use this token to access the HTTP API:
7182930412:AAHxSampleToken_ForGuideOnly_QxQ123
Keep your token secure and store it safely.`;

    expect(extractBotTokenFromText(reply)).toBe('7182930412:AAHxSampleToken_ForGuideOnly_QxQ123');
    expect(extractBotTokenFromText('Sorry, this username is already taken.')).toBeNull();
  });

  it('parses channel ID candidates from Telegram Web K location hash', () => {
    expect(parseChannelCandidatesFromHash('#-5917764703')).toEqual([
      '-1005917764703',
      '-5917764703'
    ]);
    expect(parseChannelCandidatesFromHash('#-1001982736450')).toEqual(['-1001982736450']);
    expect(parseChannelCandidatesFromHash('#@BotFather')).toEqual([]);
  });

  it('updates contenteditable text and dispatches input event when execCommand is unavailable', () => {
    const el = document.createElement('div');
    el.contentEditable = 'true';
    document.body.appendChild(el);
    let fired = 0;
    el.addEventListener('input', () => {
      fired += 1;
    });

    setContentEditableText(el, '/newbot');
    expect(el.textContent).toBe('/newbot');
    expect(fired).toBeGreaterThanOrEqual(1);
    el.remove();
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES_DIR = path.resolve(__dirname, '../public/_locales');
const EXPECTED_LOCALES = ['en', 'zh_CN', 'ru', 'es', 'pt_BR', 'hi', 'id', 'ar'];

describe('MV3 _locales parity and CWS limits', () => {
  it('provides en default_locale, zh_CN, and top 6 Telegram locales with valid extDesc length', () => {
    const dirs = fs.readdirSync(LOCALES_DIR);
    for (const loc of EXPECTED_LOCALES) {
      expect(dirs).toContain(loc);
    }

    const enRaw = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en/messages.json'), 'utf8'));
    const enKeys = Object.keys(enRaw).sort();

    for (const loc of EXPECTED_LOCALES) {
      const data = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, loc, 'messages.json'), 'utf8'));
      expect(Object.keys(data).sort()).toEqual(enKeys);
      const descLen = [...String(data.extDesc?.message || '')].length;
      expect(descLen).toBeGreaterThan(0);
      expect(descLen).toBeLessThanOrEqual(132);
    }
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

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
      const name = data.extName.message.trim();
      expect(name).toBeTruthy();
      expect([...name].length).toBeLessThanOrEqual(75);
      const descLen = [...String(data.extDesc?.message || '')].length;
      expect(descLen).toBeGreaterThan(0);
      expect(descLen).toBeLessThanOrEqual(132);
    }
  });
});

describe('TGCloud interface language', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([
    ['en-GB', 'en'], ['ar', 'en'], ['fr', 'en'], ['zh_TW', 'zh-CN'],
    ['pt-BR', 'pt-BR'], ['pt', 'pt-BR'], ['id-ID', 'id'], ['in', 'id'], ['ru-RU', 'ru']
  ])('uses %s across the drive, injected buttons and background', async (language, expected) => {
    vi.stubGlobal('chrome', { i18n: { getUILanguage: () => language } });
    const { uiLocale } = await import('../src/shared/i18n/locale');
    expect(uiLocale).toBe(expected);
    const { driveText } = await import('../src/shared/i18n/drive');
    const { contentText } = await import('../src/shared/i18n/content');
    const { backgroundText } = await import('../src/shared/i18n/background');
    const read = (group: string) => JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '../src/shared/i18n/messages', group, expected + '.json'), 'utf8'
    ));
    expect(driveText.all).toBe(read('ui').drive.all);
    expect(contentText.saveToDrive).toBe(read('content').saveToDrive);
    expect(backgroundText.saveVideo).toBe(read('background').saveVideo);
    expect(driveText.saved('中文{count}.pdf')).toContain('中文{count}.pdf');
    for (const count of [0, 1, 2, 5, 21, 22, 115]) {
      expect(driveText.total(count)).toContain(String(count));
      expect(driveText.total(count)).not.toMatch(/undefined|[{}]/);
    }
    if (expected === 'en') expect(driveText.total(1)).toBe('(1 item)');
    if (expected === 'zh-CN') expect(driveText.total(1)).toBe('（共 1 项）');
  });

  it('preserves message keys, placeholders and guide formatting in all five locales', () => {
    const dir = path.resolve(__dirname, '../src/shared/i18n/messages');
    for (const section of fs.readdirSync(dir)) {
      const load = (locale: string) => JSON.parse(fs.readFileSync(path.join(dir, section, locale + '.json'), 'utf8'));
      function compare(base: any, translated: any, key: string) {
        if (typeof base !== 'string') {
          expect(Object.keys(translated).sort(), key).toEqual(Object.keys(base).sort());
          for (const name in base) compare(base[name], translated[name], key + '.' + name);
          return;
        }
        expect(translated.trim(), key).toBeTruthy();
        const variables = (value: string) => value.match(/\{\w+\}/g)?.sort() ?? [];
        expect(variables(translated), key).toEqual(variables(base));
        if (!key.startsWith('zh-CN')) expect(translated, key).not.toMatch(/\p{Script=Han}/u);
        const stack: string[] = [];
        for (const tag of translated.match(/<[^>]+>/g) ?? []) {
          expect(tag, key).toMatch(/^<\/?(code|strong)>$/);
          if (tag.startsWith('</')) expect(stack.pop(), key).toBe(tag.replace('/', ''));
          else stack.push(tag);
        }
        expect(stack, key).toEqual([]);
      }
      for (const locale of ['en', 'zh-CN', 'pt-BR', 'id', 'ru']) compare(load('en'), load(locale), locale + '.' + section);
    }
  });

  it('uses Russian plural forms for integer counts', async () => {
    vi.stubGlobal('chrome', { i18n: { getUILanguage: () => 'ru' } });
    const { format } = await import('../src/shared/i18n/locale');
    expect([1, 2, 5, 11, 21, 22].map(n => format('{n|файл|файла|файлов}', { n })))
      .toEqual(['файл', 'файла', 'файлов', 'файлов', 'файл', 'файла']);
  });
});

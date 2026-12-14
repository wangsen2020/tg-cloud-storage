// Only Chrome's UI language controls the extension, never the host document's language.
export function resolveLocale(language: string) {
  switch (language.toLowerCase().split(/[-_]/)[0]) {
    case 'zh': return 'zh-CN';
    case 'id':
    case 'in': return 'id';
    case 'pt': return 'pt-BR';
    case 'ru': return 'ru';
    default: return 'en';
  }
}

function browserLanguage(): string {
  try {
    return globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.navigator?.language || 'en';
  } catch {
    return 'en';
  }
}

export const uiLocale = resolveLocale(browserLanguage());
const plurals = new Intl.PluralRules(uiLocale);

export function format(text: string, values: Record<string, string | number>): string {
  // {count|one|other} or {count|one|few|many} for Russian integer counts.
  return text.replace(/\{(\w+)(?:\|([^{}]+))?\}/g, (_, key: string, variants?: string) => {
    const value = values[key];
    if (!variants) return String(value);
    const forms = variants.split('|');
    const category = plurals.select(Number(value));
    if (category === 'one') return forms[0];
    if (category === 'few') return forms[1];
    return forms[forms.length - 1];
  });
}

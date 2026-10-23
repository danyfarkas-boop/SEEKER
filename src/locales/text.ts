import catalog from './catalog.json';
import aliases from './aliases.json';

type Dictionary = Record<string, Record<string, string>>;
const dictionaries = catalog as Dictionary;
const translatedValues = new Map(Object.entries(dictionaries).map(([code, dictionary]) =>
  [code, new Set(Object.values(dictionary).map(normalizeText))],
));
const reverse = new Map<string, string>();
for (const dictionary of Object.values(dictionaries)) {
  for (const [source, value] of Object.entries(dictionary)) {
    if (!/\{\{\d+\}\}/.test(source)) reverse.set(normalizeText(value), source);
  }
}
export const LOCALE_CODES = ['ro', 'en', 'es', 'fr', 'de', 'it', 'pt', 'hu', 'pl', 'nl', 'tr', 'el', 'ru', 'uk', 'ar', 'he', 'hi', 'zh', 'ja', 'ko', 'sv', 'cs', 'bg', 'sr'] as const;
export const isLocale = (code: string) => (LOCALE_CODES as readonly string[]).includes(code);
export function normalizeText(text: string) { return text.replace(/\s+/g, ' ').trim(); }
export function formatNumber(value: number, language: string) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 20 }).format(value);
}

// Static gettext-style messages. No network request or provider fallback is used.
const patterns = new Map<string, { source: string; indices: number[]; regex: RegExp }[]>();
function templates(language: string) {
  if (!patterns.has(language)) {
    const entries = new Map<string, string>();
    for (const [source, translated] of Object.entries(dictionaries[language] || {})) {
      if (!/\{\{\d+\}\}/.test(source)) continue;
      entries.set(source, source);
      // Also recognize a reply stored before the player changed languages.
      for (const dictionary of Object.values(dictionaries)) if (dictionary[source]) entries.set(dictionary[source], source);
    }
    patterns.set(language, [...entries]
      .sort(([a], [b]) => b.replace(/\{\{\d+\}\}/g, '').length - a.replace(/\{\{\d+\}\}/g, '').length)
      .map(([template, source]) => ({
        source,
        indices: [...template.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1])),
        regex: new RegExp(`^${template.split(/(\{\{\d+\}\})/).map(part =>
          /^\{\{\d+\}\}$/.test(part) ? '(.*?)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        ).join('')}$`),
      })));
  }
  return patterns.get(language)!;
}

export function localizeText(text: string, language: string): string {
  const normalized = normalizeText(text);
  // getTranslations and catalogue responses are already localized. Do not
  // reinterpret their short words through an ambiguous cross-language synonym.
  if (!dictionaries[language]?.[normalized] && translatedValues.get(language)?.has(normalized)) return text;
  const key = (aliases as Record<string, string>)[normalized] || (dictionaries[language]?.[normalized] ? normalized : reverse.get(normalized)) || normalized;
  const dictionary = dictionaries[language];
  if (!dictionary || !key) return text;
  const direct = dictionary[key];
  const spacing = (value: string) => `${/^\s/.test(text) ? ' ' : ''}${value}${/\s$/.test(text) ? ' ' : ''}`;
  if (direct !== undefined) return spacing(direct);
  for (const { source, indices, regex } of templates(language)) {
    const match = key.match(regex);
    if (!match) continue;
    const values = new Map(indices.map((index, position) => [index, match[position + 1]]));
    return spacing(dictionary[source].replace(/\{\{(\d+)\}\}/g, (_, index) => {
      const value = values.get(Number(index)) || '';
      if (/^-?\d+(?:\.\d+)?$/.test(value)) return formatNumber(Number(value), language);
      const canonical = (aliases as Record<string, string>)[normalizeText(value)] || reverse.get(normalizeText(value)) || normalizeText(value);
      return dictionary[canonical] || value;
    }));
  }
  return text;
}

export function translateTree<T>(value: T, language: string): T {
  if (typeof value === 'string') return localizeText(value, language) as T;
  if (typeof value === 'function') {
    return ((...args: unknown[]) => localizeText(value(...args), language)) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, translateTree(item, language)])) as T;
  }
  return value;
}

import romanian from './catalogs/ro.json';
import aliases from './aliases.json';

type Dictionary = Record<string, string>;
const dictionaries = new Map<string, Dictionary>();
const translatedValues = new Map<string, Set<string>>();
const reverse = new Map<string, string>();
const patterns = new Map<string, { source: string; indices: number[]; regex: RegExp }[]>();
const localeLoaders: Record<string, () => Promise<{ default: Dictionary }>> = {
  en: () => import('./catalogs/en.json'),
  es: () => import('./catalogs/es.json'),
  fr: () => import('./catalogs/fr.json'),
  de: () => import('./catalogs/de.json'),
  it: () => import('./catalogs/it.json'),
  pt: () => import('./catalogs/pt.json'),
  hu: () => import('./catalogs/hu.json'),
  pl: () => import('./catalogs/pl.json'),
  nl: () => import('./catalogs/nl.json'),
  tr: () => import('./catalogs/tr.json'),
  el: () => import('./catalogs/el.json'),
  ru: () => import('./catalogs/ru.json'),
  uk: () => import('./catalogs/uk.json'),
  ar: () => import('./catalogs/ar.json'),
  he: () => import('./catalogs/he.json'),
  hi: () => import('./catalogs/hi.json'),
  zh: () => import('./catalogs/zh.json'),
  ja: () => import('./catalogs/ja.json'),
  ko: () => import('./catalogs/ko.json'),
  sv: () => import('./catalogs/sv.json'),
  cs: () => import('./catalogs/cs.json'),
  bg: () => import('./catalogs/bg.json'),
  sr: () => import('./catalogs/sr.json'),
};

function addDictionary(code: string, dictionary: Dictionary) {
  if (dictionaries.has(code)) return;
  dictionaries.set(code, dictionary);
  translatedValues.set(code, new Set(Object.values(dictionary).map(normalizeText)));
  for (const [source, value] of Object.entries(dictionary)) {
    if (!/\{\{\d+\}\}/.test(source)) reverse.set(normalizeText(value), source);
  }
  patterns.clear();
}

addDictionary('ro', romanian as Dictionary);
export const LOCALE_CODES = ['ro', 'en', 'es', 'fr', 'de', 'it', 'pt', 'hu', 'pl', 'nl', 'tr', 'el', 'ru', 'uk', 'ar', 'he', 'hi', 'zh', 'ja', 'ko', 'sv', 'cs', 'bg', 'sr'] as const;
export const isLocale = (code: string) => (LOCALE_CODES as readonly string[]).includes(code);
export function normalizeText(text: string) { return text.replace(/\s+/g, ' ').trim(); }
export function formatNumber(value: number, language: string) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 20 }).format(value);
}

export async function loadLocale(language: string): Promise<void> {
  if (dictionaries.has(language)) return;
  if (!isLocale(language)) throw new Error(`Unsupported language: ${language}`);
  const loader = localeLoaders[language];
  if (!loader) throw new Error(`Missing translation catalog for language: ${language}`);
  const { default: dictionary } = await loader();
  addDictionary(language, dictionary);
}

// Static gettext-style messages. No network request or provider fallback is used.
function templates(language: string) {
  if (!patterns.has(language)) {
    const entries = new Map<string, string>();
    for (const [source, translated] of Object.entries(dictionaries.get(language) || {})) {
      if (!/\{\{\d+\}\}/.test(source)) continue;
      entries.set(source, source);
      // Also recognize a reply stored before the player changed languages.
      for (const dictionary of dictionaries.values()) if (dictionary[source]) entries.set(dictionary[source], source);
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
  const dictionary = dictionaries.get(language);
  if (!dictionary) return text;
  // getTranslations and catalogue responses are already localized. Do not
  // reinterpret their short words through an ambiguous cross-language synonym.
  if (!dictionary[normalized] && translatedValues.get(language)?.has(normalized)) return text;
  const key = (aliases as Record<string, string>)[normalized] || (dictionary[normalized] ? normalized : reverse.get(normalized)) || normalized;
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

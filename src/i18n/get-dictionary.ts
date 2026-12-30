import type { Locale } from './config';
import tr from './dictionaries/tr.json';
import en from './dictionaries/en.json';

export type Dictionary = typeof tr;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  tr: async () => tr,
  en: async () => en,
};

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  return dictionaries[locale]();
}

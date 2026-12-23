import { en, type Translations } from './en';
import { zh } from './zh';

export type Locale = 'zh' | 'en';

export const DICTIONARIES: Record<Locale, Translations> = {
  zh,
  en,
};

export function fmtTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

export type { Translations };

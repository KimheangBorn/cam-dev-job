import * as cheerio from 'cheerio';

export const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** HTML to plain text, keeping words in adjacent blocks apart. */
export const htmlToText = (html: string) =>
  squash(cheerio.load(html.replace(/</g, ' <')).text());

/** Date to ISO, or null when missing or unparseable. */
export function toIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** "Negotiable" says nothing, so treat it as no salary. */
export function cleanSalary(value: string | null | undefined): string | null {
  const s = squash(value ?? '');
  return /\d/.test(s) ? s : null;
}

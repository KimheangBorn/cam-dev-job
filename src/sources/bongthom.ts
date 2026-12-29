import * as cheerio from 'cheerio';
import { get } from '../http.ts';
import { squash, toIso } from '../text.ts';
import type { RawJob, Source } from '../types.ts';

export function parseBongthom(xml: string): RawJob[] {
  const $ = cheerio.load(xml, { xml: true });
  return $('item').toArray().flatMap((el) => {
    const item = $(el);
    const url = item.find('link').text().trim();
    const sourceId = item.find('guid').text().match(/\d+/)?.[0];
    if (!url || !sourceId) return [];
    const text = cheerio.load(item.find('description').text().replace(/<br\s*\/?>/g, '\n')).text();
    return [{
      sourceId,
      url,
      title: squash(item.find('title').text()),
      company: squash(text.match(/Employer:(.*)/)?.[1] ?? '') || null,
      postedAt: toIso(item.find('pubDate').text().trim()),
    }];
  });
}

// The feed has no location, salary or closing date, and job pages are
// rendered in the browser, so the feed is all we use.
export const bongthom: Source = {
  name: 'bongthom',
  label: 'Bongthom',
  list: async () => parseBongthom(await get('https://www.bongthom.com/rss.xml')),
};

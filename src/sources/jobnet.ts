import * as cheerio from 'cheerio';
import { get } from '../http.ts';
import { htmlToText, squash, toIso } from '../text.ts';
import type { RawJob, Source } from '../types.ts';

const BASE = 'https://www.jobnet.com.kh';
const KEYWORDS = ['developer', 'software', 'programmer', 'IT', 'devops', 'data engineer'];
const PAGES = 2;

export function parseJobnetList(html: string): RawJob[] {
  const $ = cheerio.load(html);
  return $('.serp-item').toArray().flatMap((el) => {
    const card = $(el);
    const link = card.find('a.search__job-title').first();
    const href = link.attr('href');
    const sourceId = href?.match(/\/(\d+)$/)?.[1];
    if (!href || !sourceId) return [];
    link.find('.QueryType').remove();
    return [{
      sourceId,
      url: new URL(href, BASE).href,
      title: squash(link.text()),
      company: squash(card.find('.search__job-subtitle').first().text()) || null,
      location: squash(card.find('.fa-location-arrow').first().parent().text()) || null,
    }];
  });
}

/** Jobnet writes US-style local times without a zone: "12/28/2026 5:59:43 PM". */
const jobnetDate = (s?: string) => (s ? toIso(`${s} GMT+0700`) : null);

export function parseJobnetDetail(html: string): Partial<RawJob> {
  const ld = cheerio.load(html)('script[type="application/ld+json"]').toArray()
    .map((el) => cheerio.load(html)(el).text());
  const posting = ld.find((s) => s.includes('JobPosting'));
  if (!posting) return {};
  // Read by field: their JSON-LD often has raw line breaks that JSON.parse rejects.
  const field = (name: string) => posting.match(new RegExp(`"${name}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`, 'i'))?.[1];
  return {
    postedAt: jobnetDate(field('datePosted')),
    expiresAt: jobnetDate(field('validThrough')),
    jobType: field('employmentType') || null,
    description: htmlToText((field('Description') ?? '').replace(/\\[nrt]/g, ' ').replace(/\\(.)/g, '$1')),
  };
}

export const jobnet: Source = {
  name: 'jobnet',
  label: 'Jobnet',
  async list() {
    const jobs = new Map<string, RawJob>();
    for (const kw of KEYWORDS) {
      for (let page = 1; page <= PAGES; page++) {
        const found = parseJobnetList(await get(`${BASE}/jobs?kw=${encodeURIComponent(kw)}&page=${page}`));
        found.forEach((j) => jobs.set(j.sourceId, j));
        if (found.length < 30) break;
      }
    }
    return [...jobs.values()];
  },
  detail: async (job) => parseJobnetDetail(await get(job.url)),
};

import { classify, extractSkills } from './classify.ts';
import type { Db } from './db.ts';
import { bongthom } from './sources/bongthom.ts';
import { camhr } from './sources/camhr.ts';
import { jobify } from './sources/jobify.ts';
import { jobnet } from './sources/jobnet.ts';
import type { RawJob, Source } from './types.ts';

export const SOURCES: Source[] = [camhr, bongthom, jobnet, jobify];

async function crawlSource(db: Db, source: Source) {
  const now = new Date().toISOString();
  try {
    const listed = await source.list();
    // Every board always has jobs, so none means its format changed.
    if (!listed.length) throw new Error('No listings found; the site may have changed');
    let matched = 0;
    for (const item of listed) {
      const track = classify(item.title);
      if (!track) {
        db.remove(source.name, item.sourceId); // it may have matched under an earlier title or rule
        continue;
      }
      matched++;
      let job: RawJob = item;
      let gotDetail = false;
      if (source.detail && !db.hasFreshDetail(source.name, item.sourceId, item.title, now)) {
        try {
          job = { ...item, ...(await source.detail(item)) };
          gotDetail = true;
        } catch (err) {
          console.warn(`[${source.name}] details failed for ${item.url}: ${(err as Error).message}`);
        }
      }
      db.save(source.name, job, track, extractSkills(`${job.title} ${job.description ?? ''}`), now, gotDetail);
    }
    db.recordRun(source.name, now, { listed: listed.length, matched });
    console.log(`[${source.name}] ${matched} tech jobs of ${listed.length} listed`);
  } catch (err) {
    const error = (err as Error).message;
    db.recordRun(source.name, now, { error });
    console.error(`[${source.name}] failed: ${error}`);
  }
}

let running: Promise<void> | null = null;
export const isCrawling = () => running !== null;

/** Crawl every source in parallel. One source failing does not affect the rest. */
export function crawlAll(db: Db, sources = SOURCES): Promise<void> {
  running ??= Promise.all(sources.map((s) => crawlSource(db, s)))
    .then(() => {})
    .finally(() => { running = null; });
  return running;
}

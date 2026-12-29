import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { RawJob, Track } from './types.ts';

export interface JobRow {
  source: string; source_id: string; title: string; url: string; track: Track;
  company: string | null; location: string | null; salary: string | null; job_type: string | null;
  posted_at: string | null; expires_at: string | null; excerpt: string | null; skills: string;
  first_seen: string; last_seen: string;
}
export interface SourceStatus {
  source: string; last_run: string; last_success: string | null; error: string | null; listed: number; matched: number;
}

/** Days a job may be missing from a source's crawls before it is hidden. */
const GRACE_DAYS = 3;

export function openDb(path = process.env.DB_PATH ?? 'data/jobs.db') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      source TEXT NOT NULL, source_id TEXT NOT NULL,
      title TEXT NOT NULL, url TEXT NOT NULL, track TEXT NOT NULL,
      company TEXT, location TEXT, salary TEXT, job_type TEXT,
      posted_at TEXT, expires_at TEXT, excerpt TEXT, skills TEXT NOT NULL DEFAULT '[]',
      first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, detail_at TEXT,
      PRIMARY KEY (source, source_id)
    );
    CREATE TABLE IF NOT EXISTS sources (
      source TEXT PRIMARY KEY, last_run TEXT NOT NULL, last_success TEXT, error TEXT,
      listed INTEGER NOT NULL DEFAULT 0, matched INTEGER NOT NULL DEFAULT 0
    );`);

  const upsert = db.prepare(`
    INSERT INTO jobs VALUES (@source, @sourceId, @title, @url, @track, @company, @location, @salary, @jobType,
      @postedAt, @expiresAt, @excerpt, @skills, @now, @now, @detailAt)
    ON CONFLICT (source, source_id) DO UPDATE SET
      title = excluded.title, url = excluded.url, track = excluded.track,
      company = COALESCE(excluded.company, company), location = COALESCE(excluded.location, location),
      salary = excluded.salary, job_type = COALESCE(excluded.job_type, job_type),
      posted_at = COALESCE(excluded.posted_at, posted_at), expires_at = COALESCE(excluded.expires_at, expires_at),
      excerpt = COALESCE(excluded.excerpt, excerpt),
      skills = CASE WHEN excluded.excerpt IS NULL THEN skills ELSE excluded.skills END,
      last_seen = excluded.last_seen, detail_at = COALESCE(excluded.detail_at, detail_at)`);

  return {
    close: () => db.close(),
    save(source: string, job: RawJob, track: Track, skills: string[], now: string, hasDetail = false) {
      const text = job.description?.trim();
      upsert.run({
        source, sourceId: job.sourceId, title: job.title, url: job.url, track, now,
        company: job.company ?? null, location: job.location ?? null, salary: job.salary ?? null,
        jobType: job.jobType ?? null, postedAt: job.postedAt ?? null, expiresAt: job.expiresAt ?? null,
        excerpt: text ? (text.length > 280 ? `${text.slice(0, 280).trimEnd()}…` : text) : null,
        skills: JSON.stringify(skills), detailAt: hasDetail ? now : null,
      });
    },
    /** Details are fetched again weekly, or once a job looks expired, since employers extend closing dates. */
    hasFreshDetail: (source: string, id: string, title: string, now: string) =>
      !!db.prepare(`SELECT 1 FROM jobs WHERE source = ? AND source_id = ? AND title = ?
        AND julianday(detail_at) > julianday(?) - 7 AND (expires_at IS NULL OR expires_at > ?)`)
        .get(source, id, title, now, now),
    remove: (source: string, id: string) => db.prepare('DELETE FROM jobs WHERE source = ? AND source_id = ?').run(source, id),
    recordRun(source: string, now: string, r: { error?: string; listed?: number; matched?: number }) {
      db.prepare(`
        INSERT INTO sources VALUES (@source, @now, @ok, @error, @listed, @matched)
        ON CONFLICT (source) DO UPDATE SET last_run = @now, last_success = COALESCE(@ok, last_success), error = @error,
          listed = CASE WHEN @ok IS NULL THEN listed ELSE @listed END,
          matched = CASE WHEN @ok IS NULL THEN matched ELSE @matched END`)
        .run({ source, now, ok: r.error ? null : now, error: r.error ?? null, listed: r.listed ?? 0, matched: r.matched ?? 0 });
    },
    /** Open jobs. Age is measured from the source's last good crawl, so an outage hides nothing. */
    activeJobs: (now: string) =>
      db.prepare(`
        SELECT j.* FROM jobs j LEFT JOIN sources s ON s.source = j.source
        WHERE (j.expires_at IS NULL OR j.expires_at >= @now)
          AND (s.last_success IS NULL OR julianday(j.last_seen) >= julianday(s.last_success) - ${GRACE_DAYS})
        ORDER BY COALESCE(j.posted_at, j.first_seen) DESC`).all({ now }) as JobRow[],
    sources: () => db.prepare('SELECT * FROM sources').all() as SourceStatus[],
  };
}
export type Db = ReturnType<typeof openDb>;

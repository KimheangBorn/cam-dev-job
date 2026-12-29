import type { JobRow } from './db.ts';

export interface Job {
  title: string; company: string | null; location: string | null; salary: string | null; jobType: string | null;
  track: string; postedAt: string | null; expiresAt: string | null; firstSeen: string;
  excerpt: string | null; skills: string[]; links: { source: string; url: string }[];
}
export interface Query { q?: string; track?: string; source?: string; skill?: string; location?: string; salary?: boolean }

const norm = (s: string) => s.toLowerCase().replace(/\b(co|ltd|plc|limited|company)\b/g, '').replace(/[^\p{L}\p{M}\p{N}+#]+/gu, '');

/** Merge the same job posted on several boards. Jobs without a company are never merged. */
export function mergeDuplicates(rows: JobRow[]): Job[] {
  const jobs = new Map<string, Job>();
  for (const r of rows) {
    const key = r.company ? `${norm(r.title)}|${norm(r.company)}` : `${r.source}:${r.source_id}`;
    const skills = JSON.parse(r.skills) as string[];
    const link = { source: r.source, url: r.url };
    const seen = jobs.get(key);
    if (!seen) {
      jobs.set(key, {
        title: r.title, company: r.company, location: r.location, salary: r.salary, jobType: r.job_type, track: r.track,
        postedAt: r.posted_at, expiresAt: r.expires_at, firstSeen: r.first_seen, excerpt: r.excerpt, skills, links: [link],
      });
      continue;
    }
    if (!seen.links.some((l) => l.source === r.source)) seen.links.push(link);
    seen.location ??= r.location;
    seen.salary ??= r.salary;
    seen.jobType ??= r.job_type;
    seen.expiresAt ??= r.expires_at;
    seen.excerpt ??= r.excerpt;
    seen.skills = [...new Set([...seen.skills, ...skills])];
  }
  return [...jobs.values()];
}

export function search(jobs: Job[], f: Query): Job[] {
  const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter((j) => {
    if (f.track && j.track !== f.track) return false;
    if (f.source && !j.links.some((l) => l.source === f.source)) return false;
    if (f.skill && !j.skills.includes(f.skill)) return false;
    if (f.location && !j.location?.includes(f.location)) return false;
    if (f.salary && !j.salary) return false;
    const text = `${j.title} ${j.company ?? ''} ${j.skills.join(' ')} ${j.excerpt ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

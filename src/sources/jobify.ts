import { getJson } from '../http.ts';
import { squash, toIso } from '../text.ts';
import type { RawJob, Source } from '../types.ts';

export interface JobifyJob {
  id: number; job_title: string; status: string; company_name?: string | null;
  city_province?: string | null; job_type?: string | null;
  min_salary?: number | null; max_salary?: number | null; is_negotiable?: number;
  created_at: string; closing_date?: string | null; skills?: string[] | null;
}
interface Page { job_posts: { data: JobifyJob[] } }
const SIZE = 100;

export function parseJobify(j: JobifyJob): RawJob {
  const range = [j.min_salary, j.max_salary].filter((n): n is number => !!n);
  return {
    sourceId: String(j.id),
    title: squash(j.job_title),
    url: `https://jobify.works/jobs/${j.id}`,
    company: j.company_name || null,
    location: j.city_province || null,
    salary: range.length ? [...new Set(range)].map((n) => `$${n}`).join('-') : null,
    jobType: j.job_type || null,
    postedAt: toIso(j.created_at),
    expiresAt: toIso(j.closing_date),
    description: j.skills?.length ? `Skills: ${j.skills.map(squash).join(', ')}` : null,
  };
}

export const jobify: Source = {
  name: 'jobify',
  label: 'Jobify',
  async list() {
    const jobs = new Map<number, JobifyJob>();
    for (let page = 1; page <= 10; page++) {
      const { data } = (await getJson<Page>(`https://api-v1.jobify.works/api/v1/jobposts?page=${page}&limit=${SIZE}`)).job_posts;
      const before = jobs.size;
      data.forEach((j) => jobs.set(j.id, j));
      if (jobs.size === before) break; // past the end, or paging is ignored
    }
    return [...jobs.values()].filter((j) => j.status === 'active').map(parseJobify);
  },
};

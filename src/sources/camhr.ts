import { getJson } from '../http.ts';
import { cleanSalary, htmlToText, squash, toIso } from '../text.ts';
import type { RawJob, Source } from '../types.ts';

const API = 'https://api.camhr.com/v1.0.0';
interface Label { label: string }
export interface CamhrJob {
  id: string; title: string; pubdate: string; expdate: string;
  salaryId?: Label; termId?: Label; employer?: { company?: string };
  locations?: { locationId?: Label; addressCodePlace?: { path?: { nameEn?: string }[] } | null }[];
}
interface Page { data: { totalPage: number; result: CamhrJob[] } }
interface Detail { data: { description?: string | null; requirement?: string | null } }

export const parseCamhr = (j: CamhrJob): RawJob => ({
  sourceId: j.id,
  title: squash(j.title),
  url: `https://www.camhr.com/a/job/${j.id}`,
  company: j.employer?.company ?? null,
  location: [...new Set((j.locations ?? []).map((l) => l.addressCodePlace?.path?.[0]?.nameEn || l.locationId?.label).filter(Boolean))].join(', ') || null,
  salary: cleanSalary(j.salaryId?.label),
  jobType: j.termId?.label || null,
  postedAt: toIso(j.pubdate),
  expiresAt: toIso(j.expdate),
});

export const camhr: Source = {
  name: 'camhr',
  label: 'CamHR',
  async list() {
    const jobs: RawJob[] = [];
    for (let page = 1, pages = 1; page <= Math.min(pages, 30); page++) {
      const { data } = await getJson<Page>(`${API}/jobs?page=${page}&size=100`);
      pages = data.totalPage;
      jobs.push(...data.result.map(parseCamhr));
    }
    return jobs;
  },
  async detail(job) {
    const { data } = await getJson<Detail>(`${API}/jobs/${job.sourceId}`);
    return { description: htmlToText(`${data.description ?? ''}\n${data.requirement ?? ''}`) };
  },
};

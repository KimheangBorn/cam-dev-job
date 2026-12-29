import express from 'express';
import cron from 'node-cron';
import { fileURLToPath } from 'node:url';
import { crawlAll, isCrawling, SOURCES } from './crawler.ts';
import { openDb } from './db.ts';
import { mergeDuplicates, search } from './search.ts';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '127.0.0.1';
const REFRESH_COOLDOWN_MS = 15 * 60_000;

const db = openDb();
const app = express();
app.disable('x-powered-by');
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

const lastRun = () => Math.max(0, ...db.sources().map((s) => Date.parse(s.last_run)));
const text = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 200) : undefined);

app.get('/api/jobs', (req, res) => {
  const all = mergeDuplicates(db.activeJobs(new Date().toISOString()));
  const { q, track, source, skill, location, salary } = req.query;
  const jobs = search(all, {
    q: text(q), track: text(track), source: text(source), skill: text(skill), location: text(location), salary: salary === '1',
  });
  const inTrack = search(all, { track: text(track) });
  const count = new Map<string, number>();
  for (const s of inTrack.flatMap((j) => j.skills)) count.set(s, (count.get(s) ?? 0) + 1);
  res.json({
    jobs,
    total: inTrack.length,
    skills: [...count].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, count: n })),
    locations: [...new Set(inTrack.flatMap((j) => j.location?.split(', ') ?? []))].sort(),
  });
});

app.get('/api/status', (_req, res) => {
  const status = new Map(db.sources().map((s) => [s.source, s]));
  res.json({
    crawling: isCrawling(),
    sources: SOURCES.map(({ name, label }) => {
      const s = status.get(name);
      return { name, label, lastSuccess: s?.last_success ?? null, failed: !!s?.error, listed: s?.listed ?? 0, matched: s?.matched ?? 0 };
    }),
  });
});

app.post('/api/crawl', (_req, res) => {
  if (!isCrawling()) {
    if (Date.now() - lastRun() < REFRESH_COOLDOWN_MS) {
      res.status(429).json({ error: 'Already refreshed in the last 15 minutes.' });
      return;
    }
    void crawlAll(db);
  }
  res.status(202).json({ crawling: true });
});

app.listen(PORT, HOST, (err?: Error) => {
  if (err) throw err;
  console.log(`Cambodia Dev Jobs: http://${HOST}:${PORT}`);
  // Crawl every 6 hours, and at startup if the data is older than that.
  cron.schedule('0 */6 * * *', () => void crawlAll(db), { timezone: 'Asia/Phnom_Penh' });
  if (Date.now() - lastRun() > 6 * 3600_000) void crawlAll(db);
});

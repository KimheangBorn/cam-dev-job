import robotsParser from 'robots-parser';

const USER_AGENT = 'CambodiaDevJobsBot/1.0';
const DELAY_MS = 1000;
const TIMEOUT_MS = 25_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const queues = new Map<string, Promise<unknown>>();
const robots = new Map<string, ReturnType<typeof loadRobots>>();

async function request(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        // 'en-US', not 'en': CamHR answers plain 'en' in Chinese.
        headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (attempt >= 3 || (res.status < 500 && res.status !== 429)) return res;
      await res.body?.cancel();
    } catch (err) {
      if (attempt >= 3) throw err;
    }
    await sleep(2000 * attempt);
  }
}

async function loadRobots(origin: string) {
  const url = `${origin}/robots.txt`;
  const res = await request(url);
  // RFC 9309: a missing robots.txt (4xx) allows all; a server error does not.
  if (res.status >= 500) throw new Error(`${url} returned ${res.status}; not crawling`);
  return robotsParser(url, res.ok ? await res.text() : '');
}

/** GET a page: one request at a time per site, spaced out, obeying robots.txt. */
export function get(url: string): Promise<string> {
  const { origin } = new URL(url);
  const run = async () => {
    if (!robots.has(origin)) robots.set(origin, loadRobots(origin));
    let rules;
    try {
      rules = await robots.get(origin)!;
    } catch (err) {
      robots.delete(origin); // retry on the next crawl
      throw err;
    }
    if (rules.isAllowed(url, USER_AGENT) === false) throw new Error(`robots.txt disallows ${url}`);
    await sleep(DELAY_MS);
    const res = await request(url);
    if (!res.ok) throw new Error(`${url} returned ${res.status}`);
    return res.text();
  };
  const result = (queues.get(origin) ?? Promise.resolve()).then(run, run);
  queues.set(origin, result.catch(() => {}));
  return result;
}

export const getJson = async <T>(url: string): Promise<T> => JSON.parse(await get(url)) as T;

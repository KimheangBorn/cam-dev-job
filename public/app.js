const $ = (id) => document.getElementById(id);
const form = $('filters');
const DAY = 86_400_000;
let labels = {};
let request = 0;

/** Build an element. Text is always set as text, so crawled content can't inject HTML. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null && c !== ''));
  return node;
}

const date = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Phnom_Penh' });

function ago(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  return mins < 1440 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} d ago`;
}

function jobCard(job) {
  const [first] = job.links;
  const link = (l, text) => el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, text);
  const isNew = job.postedAt && Date.now() - new Date(job.postedAt) < 2 * DAY;
  const meta = el('div', { className: 'meta' }, [job.company, job.location, job.jobType].filter(Boolean).join(' · '));
  if (job.salary) meta.append(meta.textContent ? ' · ' : '', el('span', { className: 'salary' }, job.salary));

  const foot = el('div', { className: 'foot' });
  if (job.postedAt) foot.append(`Posted ${date(job.postedAt)} · `);
  if (job.expiresAt) {
    const soon = new Date(job.expiresAt) - Date.now() < 3 * DAY;
    foot.append(el('span', { className: soon ? 'closing' : '' }, `Closes ${date(job.expiresAt)}`), ' · ');
  }
  job.links.forEach((l, i) => foot.append(i ? ', ' : '', link(l, labels[l.source] ?? l.source)));

  return el('li', {},
    el('h2', {}, link(first, job.title), isNew ? el('span', { className: 'new' }, 'New') : null),
    meta,
    job.excerpt ? el('p', { className: 'excerpt' }, job.excerpt) : null,
    foot);
}

function setOptions(select, values) {
  const current = select.value;
  select.replaceChildren(select.options[0], ...values.map(([value, text]) => el('option', { value }, text)));
  select.value = values.some(([v]) => v === current) ? current : '';
}

const params = () => new URLSearchParams([...new FormData(form)].filter(([, v]) => v));

async function loadJobs() {
  const id = ++request;
  const query = params();
  const url = new URLSearchParams(query);
  if (!form.track.value) url.set('track', 'all'); // the default is software, so record "all"
  else if (form.track.value === 'software') url.delete('track');
  history.replaceState(null, '', url.size ? `?${url}` : location.pathname);
  try {
    const res = await fetch(`/api/jobs?${query}`);
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    const data = await res.json();
    if (id !== request) return; // a newer search has started
    $('jobs').replaceChildren(...data.jobs.map(jobCard));
    $('summary').textContent = data.jobs.length ? `${data.jobs.length} of ${data.total} jobs`
      : data.total ? 'No jobs match these filters.' : 'No jobs found yet.';
    setOptions(form.location, data.locations.map((l) => [l, l]));
    const skills = data.skills.slice(0, 16);
    const active = form.skill.value;
    if (active && !skills.some((s) => s.name === active)) skills.unshift({ name: active, count: 0 });
    $('skills').replaceChildren(...skills.map(({ name, count }) => {
      const button = el('button', { type: 'button' }, `${name} ${count}`);
      button.setAttribute('aria-pressed', String(name === active));
      button.onclick = () => { form.skill.value = name === active ? '' : name; loadJobs(); };
      return button;
    }));
  } catch (err) {
    if (id === request) $('summary').textContent = `Could not load jobs. ${err.message}`;
  }
}

async function loadStatus() {
  const { crawling, sources } = await (await fetch('/api/status')).json();
  labels = Object.fromEntries(sources.map((s) => [s.name, s.label]));
  setOptions(form.source, sources.map((s) => [s.name, s.label]));
  $('sources').replaceChildren(...sources.map((s) => el('div', { className: s.failed ? 'failed' : '' },
    `${s.label}: ${s.lastSuccess ? `${s.matched} tech jobs of ${s.listed}, checked ${ago(s.lastSuccess)}` : 'not checked yet'}`
    + (s.failed ? ' (last check failed)' : ''))));
  $('refresh').disabled = crawling;
  $('refresh').textContent = crawling ? 'Checking job boards…' : 'Check for new jobs';
  return crawling;
}

async function watchCrawl() {
  let wasCrawling = false;
  try {
    while (await loadStatus()) {
      wasCrawling = true;
      await new Promise((r) => setTimeout(r, 3000));
    }
  } catch {
    $('message').textContent = 'Lost contact with the server.';
    $('refresh').disabled = false;
  }
  if (wasCrawling) await loadJobs();
}

$('refresh').onclick = async () => {
  $('message').textContent = '';
  const res = await fetch('/api/crawl', { method: 'POST' }).catch(() => null);
  if (!res?.ok) $('message').textContent = (await res?.json().catch(() => null))?.error ?? 'Could not start the check.';
  else watchCrawl();
};

let timer;
form.addEventListener('submit', (e) => { e.preventDefault(); loadJobs(); });
form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(loadJobs, 200); });

// Restore filters from the URL, so a search can be bookmarked.
const saved = new URLSearchParams(location.search);
await loadStatus().catch(() => {});
for (const [key, value] of saved) {
  const field = form.elements[key];
  if (!field) continue;
  if (field.type === 'checkbox') field.checked = value === '1';
  else if (key === 'track') field.value = value === 'all' ? '' : value;
  else {
    if (key === 'location') field.add(new Option(value, value));
    field.value = value;
  }
}
await loadJobs();
watchCrawl();

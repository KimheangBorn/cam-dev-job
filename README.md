# Cambodia Dev Jobs

Collects software and IT job openings in Cambodia from CamHR, Bongthom, Jobnet and Jobify into one searchable page.

    npm install
    npm start          # http://127.0.0.1:3000

The app crawls at startup if its data is over 6 hours old, then every 6 hours while it runs. A full first crawl takes about 3 minutes.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start, and restart on code changes |
| `npm run crawl` | Crawl once and exit; exits with 1 if any source failed |
| `npm test` / `npm run typecheck` | Checks |

Settings (environment variables): `PORT` (3000), `HOST` (127.0.0.1; use 0.0.0.0 to accept outside connections), `DB_PATH` (data/jobs.db).

## How it works

- `src/sources/`: one file per job board. To add a board, write a `Source` and add it to `SOURCES` in `src/crawler.ts`.
- `src/classify.ts`: decides from the title whether a job is software, other IT, or neither, and tags skills. Fix wrongly included or missing jobs here, and add the title to `test/classify.test.ts`.
- `src/http.ts`: one request at a time per site, 1 second apart, obeying robots.txt.
- `src/db.ts`: SQLite storage. Jobs are hidden once they expire or have been missing from their board for 3 days.

Only a short excerpt of each description is stored, and every job links to the original post.

## Limits

- Bongthom's feed has no location, salary or closing date.
- Jobify does not name the employer, so its jobs can't be matched with copies on other boards.
- CamHR and Jobify are read through the undocumented APIs behind their own websites, which may change. Check each board's terms, or ask for permission, before running this as a public service.

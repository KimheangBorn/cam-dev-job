import { crawlAll } from './crawler.ts';
import { openDb } from './db.ts';

const db = openDb();
await crawlAll(db);
const failed = db.sources().filter((s) => s.error);
db.close();
process.exitCode = failed.length ? 1 : 0;

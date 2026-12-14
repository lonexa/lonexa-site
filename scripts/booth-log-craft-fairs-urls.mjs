/**
 * Monthly refresh helper for data/craft-fairs-kentucky-2027.json: fetches every
 * fair's URL and source URLs and prints the HTTP status of each. Network only,
 * so it is not part of `npm test`. Exits 1 if any URL does not answer 200.
 *
 *   node scripts/booth-log-craft-fairs-urls.mjs
 *
 * A 404 means the organizer moved or removed the page: find the new one on the
 * organizer's own site before changing the row, and never replace it with a
 * listing site.
 */

import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../data/craft-fairs-kentucky-2027.json', import.meta.url), 'utf8'));
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

const urls = [...new Set(DATA.fairs.flatMap((f) => [f.url, ...f.sources]))];
let bad = 0;
for (const url of urls) {
  let status;
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    status = res.status;
  } catch (e) {
    status = `error: ${e.cause?.code || e.message}`;
  }
  if (status !== 200) bad++;
  console.log(`${status === 200 ? 'ok ' : 'BAD'} ${status}  ${url}`);
}
console.log(`\n${urls.length} URLs, ${bad} not 200`);
process.exit(bad ? 1 : 0);

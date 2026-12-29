/**
 * For /repair-count/dealership-has-had-my-car-for-a-month/:
 *   - writes assets/repair-count/domain/*.js, the app's own code as a browser loads it
 *     (type annotations stripped, nothing else changed);
 *   - fills the page's table of day counts, between the days-table markers.
 *
 *   node scripts/repair-count-days.mjs
 *
 * The rest of the page is hand-written. Every number in the table comes from the
 * app's states.ts, where each was read on the official page linked beside it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

import { spanText } from './repair-count/engine.ts';
import { ALL_STATES, ruleFor } from './repair-count/states.ts';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['dates', 'numbers', 'states', 'engine'];
export const PAGE = 'repair-count/dealership-has-had-my-car-for-a-month/index.html';

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/repair-count/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/repair-count-days.mjs. Do not edit.\n${js}`;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/’/g, '&rsquo;');
const KIND = { calendar: 'days', business: 'business days', 'business-sat': 'business days, Saturdays included' };

/** "30 business days, for the same defect" */
export const daysText = (r) =>
  `${r.days} ${KIND[r.dayKind]}${r.daysPerDefect ? ', for the same defect' : ''}${r.daysWithinMonths ? `, in any ${r.daysWithinMonths} months` : ''}`;

/** Which days count: the stretch of time and miles, and anything else that changes the day count. */
export function withinText(r) {
  const span = r.daysSpan ?? r.span;
  const out = [];
  if (span) out.push(spanText(span));
  if (r.firstWithin) out.push(`first visit for the defect within ${spanText(r.firstWithin)}`);
  if (r.loanerDaysFree) out.push('days with a comparable loaner are left out');
  if (r.pickupDayFree) out.push('the pick-up day is left out');
  if (r.code === 'MT') out.push('counted from your written notice');
  if (r.code === 'WA') out.push('at least 15 of the days inside the maker’s warranty');
  if (out.length === 0) out.push('the state guide doesn’t say how long');
  const s = out.join('; ');
  return s[0].toUpperCase() + s.slice(1);
}

export function table() {
  const rows = ALL_STATES.map(({ code, name, read }) => {
    if (!read) return `          <tr><th scope="row">${name}</th><td data-label="Days">No number here</td><td data-label="Counted within">We couldn&rsquo;t read the state&rsquo;s page, so ask the state</td><td data-label="Official page">&ndash;</td></tr>`;
    const r = ruleFor(code);
    return `          <tr><th scope="row">${name}</th><td data-label="Days">${esc(daysText(r))}</td><td data-label="Counted within">${esc(withinText(r))}</td><td data-label="Official page"><a href="${esc(r.url)}">${esc(r.cite)}</a></td></tr>`;
  });
  return rows.join('\n');
}

const REGION = /(<!-- days-table -->\n)[\s\S]*?(\n\s*<!-- \/days-table -->)/;
export const withTable = (html) => {
  if (!REGION.test(html)) throw new Error('no days-table region');
  return html.replace(REGION, (_, a, b) => a + table() + b);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/repair-count/domain/${f}.js`, ROOT), browserFile(f));
  const page = new URL(PAGE, ROOT);
  writeFileSync(page, withTable(readFileSync(page, 'utf8')));
}

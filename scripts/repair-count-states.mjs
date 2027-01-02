/**
 * Fills /repair-count/lemon-law-by-state/ from the Repair Count app's own table
 * of state numbers, scripts/repair-count/states.ts, with the laws, corrections and
 * extra states in data/lemon-law-statutes.mjs.
 *
 *   node scripts/repair-count-states.mjs
 *
 * The rest of the page is hand-written. Only these change:
 *   - what is between <!-- ll:NAME --> and <!-- /ll:NAME -->;
 *   - the text of any <span data-ll="...">;
 *   - the FAQPage structured data, copied from the questions on the page.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ADDED, CHANGES, CHECKED } from '../data/lemon-law-statutes.mjs';
import { ruleLines } from './repair-count/engine.ts';
import { grouped } from './repair-count/numbers.ts';
import { STATES as APP_STATES } from './repair-count/states.ts';

const ROOT = new URL('../', import.meta.url);
export const PAGE = 'repair-count/lemon-law-by-state/index.html';
const HOLIDAYS = 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/';

/** All 50 states and D.C., alphabetical. */
export const STATES = [...APP_STATES.map((r) => ({ ...r, ...CHANGES[r.code] })), ...ADDED].sort((a, b) => a.name.localeCompare(b.name));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/’/g, '&rsquo;');
const list = (names) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** "24 months or 18,000 miles". Every span with both ends at whichever comes first, except Arkansas. */
function span(s) {
  const parts = [s.months && `${s.months} months`, s.miles && `${grouped(s.miles)} miles`].filter(Boolean);
  if (!parts.length) return 'the factory warranty';
  return `${parts.join(' or ')}${s.later ? ', whichever is later' : ''}${s.warranty ? ', or the warranty if shorter' : ''}`;
}

export function visitsText(r) {
  return `${r.attempts}${r.plusFinal === 'all' ? ' plus a final try' : ''}${r.total ? `, or ${r.total} for all defects together` : ''}`;
}

export function safetyText(r) {
  if (!r.safety) return 'No lower number';
  const { attempts, what, span: within } = r.safety;
  return `${attempts}${r.plusFinal ? ' plus a final try' : ''}${what === 'brakes' ? ', brakes or steering only' : ''}${within ? `, within ${span(within)}` : ''}`;
}

export function daysText(r) {
  const kind = r.dayKind === 'calendar' ? '' : ' business days';
  const n = r.days === 31 ? 'More than 30' : String(r.days);
  return `${n}${kind}${r.daysPerDefect ? ', same defect' : ''}${r.daysWithinMonths ? `, in any ${r.daysWithinMonths} months` : ''}${r.loanerDaysFree ? ', not counting days with a comparable loaner' : ''}${r.warrantyDays ? `, at least ${r.warrantyDays} of them during the warranty` : ''}`;
}

export function withinText(r) {
  const out = [];
  if (r.span) out.push(span(r.span));
  if (r.firstWithin) out.push(`${r.starts ?? 'first visit'} within ${span(r.firstWithin)}`);
  if (r.attemptsWithinMonthsOfFirst) out.push(`visits within ${r.attemptsWithinMonthsOfFirst} months of the first`);
  if (r.daysSpan) out.push(`days within ${span(r.daysSpan)}`);
  const text = out.join('; ') ;
  return text[0].toUpperCase() + text.slice(1);
}

const lines = (r) => ruleLines(r).map((l) => l.replace(/^31 days/, 'More than 30 days')
  .replace(/^The first visit for the defect must fall within/, r.starts === 'defect reported' ? 'The defect must be reported within' : r.starts ? 'The defect must appear within' : '$&'));

/** What the state picker shows. The same sentences as the app's Rules screen. */
export const picks = () => STATES.map((r) => ({
  code: r.code, name: r.name, attempts: r.attempts, days: r.days, business: r.dayKind !== 'calendar', same: !!r.daysPerDefect,
  // California and Delaware say "more than 30", which the app holds as 31.
  over: r.days === 31, lines: lines(r), notice: r.notice, note: r.note ?? null, cite: r.cite, url: r.url, official: !r.unofficial,
}));

const link = (text, url) => `<a href="${esc(url)}">${esc(text)}</a>`;
const mark = (r) => (r.unofficial || r.partly ? ' <a href="#unofficial" aria-label="See the note on this row">&dagger;</a>' : '');
const row = (r) => `          <tr id="${r.name.toLowerCase().replace(/ /g, '-')}"><td>${esc(r.name)}${mark(r)}</td>`
  + `<td data-label="Repair attempts">${visitsText(r)}</td><td data-label="If dangerous">${safetyText(r)}</td>`
  + `<td data-label="Days in the shop">${daysText(r)}</td><td data-label="Counted within">${withinText(r)}</td>`
  + `<td data-label="Law">${link(r.cite, r.url)}</td></tr>`;
const source = ([name, url]) => `        <li>${esc(name)}: ${link(url, url)}</li>`;

const REGIONS = {
  options: () => STATES.map((s) => `<option value="${s.code}">${esc(s.name)}</option>`).join(''),
  rows: () => `\n${STATES.map(row).join('\n')}\n          `,
  sources: () => `\n${[
    ...STATES.flatMap((r) => [[`${r.name}, ${r.cite}`, r.url], ...(r.copy ? [[`${r.name}, ${r.copy.cite}`, r.copy.url]] : [])]),
    ['Federal holidays, for states that count business days', HOLIDAYS],
  ].map(source).join('\n')}\n        `,
};

const count = (f) => STATES.filter(f).length;
const names = (f) => list(STATES.filter(f).map((r) => (r.code === 'DC' ? 'the District of Columbia' : r.name)));
const danger = (n) => (r) => r.safety?.attempts === n && r.safety.what === 'danger';
export const FACTS = {
  three: () => count((r) => r.attempts === 3),
  // The District of Columbia is one of the fours, and the text says so.
  fourStates: () => count((r) => r.attempts === 4 && r.code !== 'DC'),
  threeNames: () => names((r) => r.attempts === 3),
  fourNames: () => names((r) => r.attempts === 4),
  safety: () => count((r) => r.safety),
  oneNames: () => names(danger(1)),
  twoNames: () => names(danger(2)),
  brakeNames: () => names((r) => r.safety?.what === 'brakes'),
  thirty: () => count((r) => r.days === 30 || r.days === 31),
  fifteen: () => names((r) => r.days === 15),
  twenty: () => names((r) => r.days === 20),
  business: () => count((r) => r.dayKind !== 'calendar'),
  sameDefect: () => names((r) => r.daysPerDefect),
  finalNames: () => names((r) => r.finalTry),
  checked: () => new Date(`${CHECKED}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' }),
};

const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function build(html) {
  let out = html;
  for (const [name, make] of Object.entries(REGIONS)) {
    const [open, close] = [`<!-- ll:${name} -->`, `<!-- /ll:${name} -->`];
    const [a, b] = [out.indexOf(open), out.indexOf(close)];
    if (a < 0 || b < a) throw new Error(`no ll:${name} region`);
    out = out.slice(0, a + open.length) + make() + out.slice(b);
  }
  // Comments can't sit inside a JSON block, so this one is found by its id.
  out = out.replace(/(<script type="application\/json" id="ll-states">)[\s\S]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(picks()).replace(/</g, '\\u003c') + b);
  out = out.replace(/(<span data-ll="(\w+)">)[^<]*(<\/span>)/g, (_, a, key, b) => a + FACTS[key]() + b);
  out = out.replace(/("dateModified": ")[^"]*/, (_, a) => a + CHECKED);
  const faq = [...out.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)]
    .map(([, q, a]) => ({ '@type': 'Question', name: text(q), acceptedAnswer: { '@type': 'Answer', text: text(a) } }));
  return out.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (_, a, b) => `${a}\n${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq }, null, 2)}\n${b}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL(PAGE, ROOT);
  writeFileSync(file, build(readFileSync(file, 'utf8')));
  console.log(`${STATES.length} states written to ${PAGE}`);
}

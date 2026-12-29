/**
 * Fills /repair-count/lemon-law-by-state/ from the Repair Count app's own table
 * of state numbers, scripts/repair-count/states.ts.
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

import { ruleLines } from './repair-count/engine.ts';
import { grouped } from './repair-count/numbers.ts';
import { ALL_STATES, STATES, UNREAD } from './repair-count/states.ts';

const ROOT = new URL('../', import.meta.url);
export const PAGE = 'repair-count/lemon-law-by-state/index.html';
const HOLIDAYS = 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/’/g, '&rsquo;');
const list = (names) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** "24 months or 18,000 miles". Every span with both ends at whichever comes first, except Arkansas. */
function span(s) {
  const parts = [s.months && `${s.months} months`, s.miles && `${grouped(s.miles)} miles`].filter(Boolean);
  if (!parts.length) return 'the factory warranty';
  return `${parts.join(' or ')}${s.later ? ', whichever is later' : ''}${s.warranty ? ', or the warranty if shorter' : ''}`;
}

export function visitsText(r) {
  const out = [String(r.attempts)];
  if (r.safety) out.push(`${r.safety.attempts} ${r.safety.what === 'brakes' ? 'for brakes or steering' : 'if dangerous'}${r.safety.span ? ` (within ${span(r.safety.span)})` : ''}`);
  if (r.total) out.push(`${r.total} for all defects together`);
  return out.join('; ');
}

export function daysText(r) {
  const kind = r.dayKind === 'calendar' ? '' : ' business days';
  const n = r.days === 31 ? 'More than 30' : String(r.days);
  return `${n}${kind}${r.daysPerDefect ? ', same defect' : ''}${r.daysWithinMonths ? `, in any ${r.daysWithinMonths} months` : ''}${r.loanerDaysFree ? ', not counting days with a comparable loaner' : ''}`;
}

export function withinText(r) {
  const out = [];
  if (r.span) out.push(span(r.span));
  if (r.firstWithin) out.push(`first visit within ${span(r.firstWithin)}`);
  if (r.attemptsWithinMonthsOfFirst) out.push(`visits within ${r.attemptsWithinMonthsOfFirst} months of the first`);
  if (r.daysSpan) out.push(`days within ${span(r.daysSpan)}`);
  const text = out.join('; ') || 'Not stated on the page we read';
  return text[0].toUpperCase() + text.slice(1);
}

/** What the state picker shows. The same sentences as the app's Rules screen. */
export const picks = () => STATES.map((r) => ({
  code: r.code, name: r.name, attempts: r.attempts, days: r.days, business: r.dayKind !== 'calendar', same: !!r.daysPerDefect,
  // California and Delaware say "more than 30", which the app holds as 31.
  over: r.days === 31, lines: ruleLines(r).map((l) => l.replace(/^31 days/, 'More than 30 days')), notice: r.notice, note: r.note ?? null, cite: r.cite, url: r.url,
}));

const REGIONS = {
  options: () => ALL_STATES.map((s) => `<option value="${s.code}">${esc(s.name)}</option>`).join(''),
  rows: () => `\n${STATES.map((r) => `          <tr id="${r.name.toLowerCase().replace(/ /g, '-')}"><td><a href="${esc(r.url)}">${esc(r.name)}</a></td><td data-label="Repairs, same defect">${visitsText(r)}</td><td data-label="Days in the shop">${daysText(r)}</td><td data-label="Counted within">${withinText(r)}</td></tr>`).join('\n')}\n          `,
  sources: () => `\n${[...STATES.map((r) => [`${r.name}, ${r.cite}`, r.url]), ['Federal holidays, for states that count business days', HOLIDAYS]].map(([name, url]) => `        <li>${esc(name)}: <a href="${esc(url)}">${esc(url)}</a></li>`).join('\n')}\n        `,
};

const count = (f) => STATES.filter(f).length;
export const FACTS = {
  three: () => count((r) => r.attempts === 3),
  four: () => count((r) => r.attempts === 4),
  safety: () => count((r) => r.safety),
  thirty: () => count((r) => r.days === 30 || r.days === 31),
  business: () => count((r) => r.dayKind !== 'calendar'),
  final: () => count((r) => r.finalTry),
  fifteen: () => list(STATES.filter((r) => r.days === 15).map((r) => r.name)),
  longest: () => { const r = [...STATES].sort((a, b) => b.days - a.days)[0]; return `${r.name}, at ${r.days}`; },
  unread: () => list(UNREAD.map((u) => u.name)),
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
  const faq = [...out.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)]
    .map(([, q, a]) => ({ '@type': 'Question', name: text(q), acceptedAnswer: { '@type': 'Answer', text: text(a) } }));
  return out.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (_, a, b) => `${a}\n${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq }, null, 2)}\n${b}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL(PAGE, ROOT);
  writeFileSync(file, build(readFileSync(file, 'utf8')));
  console.log(`${STATES.length} states written to ${PAGE}`);
}

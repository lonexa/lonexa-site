/**
 * Fills the tables, the bar list, the ranges and the FAQ data on
 * /steady-increment/bar-weights/ and /steady-increment/smith-machine-bar-weight/
 * from data/steady-increment-bar-weights.json.
 *
 *   node scripts/steady-increment-bar-weights.mjs
 *
 * The rest of both pages is hand-written. Only these change:
 *   - what is between <!-- bw:NAME --> and <!-- /bw:NAME -->;
 *   - the text of any <span data-bw="...">;
 *   - the FAQPage structured data, copied from the questions on the page.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { countBoxes, barTotal, totalHtml, COUNTS } from '../assets/steady-increment/bar-weights.js';
import { plateBoxes } from '../assets/steady-increment/plate-calculator.js';
import { convert, show } from '../assets/steady-increment/units.js';

const ROOT = new URL('../', import.meta.url);
export const DATA = JSON.parse(readFileSync(new URL('data/steady-increment-bar-weights.json', ROOT), 'utf8'));
export const PAGES = ['steady-increment/bar-weights/index.html', 'steady-increment/smith-machine-bar-weight/index.html'];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const rowsOf = (group) => DATA.rows.filter((r) => r.group === group);
const low = (r, unit) => convert(r.value, r.unit, unit);
const high = (r, unit) => convert(r.valueMax ?? r.value, r.unit, unit);
const span = (a, b, sep = '&ndash;') => (show(a) === show(b) ? show(a) : `${show(a)}${sep}${show(b)}`);
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Lightest and heaviest published weight in a group. */
export function range(group, unit) {
  const rows = rowsOf(group);
  return [Math.min(...rows.map((r) => low(r, unit))), Math.max(...rows.map((r) => high(r, unit)))];
}

/** The middle figure of a group, using the middle of a row that gives two. */
export function middle(group, unit = 'lb') {
  const all = rowsOf(group).map((r) => (low(r, unit) + high(r, unit)) / 2).sort((a, b) => a - b);
  const m = all.length / 2;
  return all.length % 2 ? all[Math.floor(m)] : (all[m - 1] + all[m]) / 2;
}

function row(r) {
  const note = r.note ? `<span class="bw-note">${esc(r.note)}</span>` : '';
  return `<tr id="${r.id}"><td><a href="${esc(r.source)}">${esc(r.brand)} ${esc(r.model)}</a>${note}<span class="bw-note">Checked ${day(r.checked)}</span></td><td class="num">${span(low(r, 'lb'), high(r, 'lb'))}</td><td class="num">${span(low(r, 'kg'), high(r, 'kg'))}</td></tr>`;
}

const HEAD = (first) => `<thead><tr><th>${first}</th><th>lb</th><th>kg</th></tr></thead>`;
const byWeight = (a, b) => high(b, 'lb') - high(a, 'lb');

function table(groups, first) {
  const bodies = groups.map((g) => {
    const head = groups.length > 1 ? `<tr class="bw-group" id="${g.id}"><th colspan="3" scope="rowgroup">${esc(g.name)}</th></tr>\n` : '';
    return `<tbody>\n${head}${[...rowsOf(g.id)].sort(byWeight).map(row).join('\n')}\n</tbody>`;
  });
  return `<div class="table-wrap"><table class="bw">${HEAD(first)}\n${bodies.join('\n')}\n</table></div>`;
}

const groupsIn = (t) => DATA.groups.filter((g) => g.table === t);

function summary() {
  const rows = [...groupsIn('bars'), ...groupsIn('smith'), ...groupsIn('sleds')].map((g) => {
    const n = rowsOf(g.id).length;
    const to = g.id === 'smith' ? '/steady-increment/smith-machine-bar-weight/' : `#${g.id}`;
    return `<tr data-group="${g.id}"><td><a href="${to}">${esc(g.name)}</a><span class="bw-note">${n} ${n === 1 ? 'model' : 'models'}</span></td><td class="num">${span(...range(g.id, 'lb'))}</td><td class="num">${span(...range(g.id, 'kg'))}</td></tr>`;
  });
  return `<div class="table-wrap"><table class="bw">${HEAD('Bar or machine')}\n<tbody>\n${rows.join('\n')}\n</tbody></table></div>`;
}

/** Models with one figure only; a bar that comes in several weights has to be typed. */
function picker() {
  const groups = DATA.groups.map((g) => {
    const options = [...rowsOf(g.id)].filter((r) => !r.valueMax).sort(byWeight)
      .map((r) => `<option value="${r.id}" data-weight="${r.value}" data-unit="${r.unit}">${esc(r.brand)} ${esc(r.model)}: ${r.value} ${r.unit}</option>`);
    return `<optgroup label="${esc(g.name)}">${options.join('')}</optgroup>`;
  });
  return `<option value="">Type the weight instead</option>${groups.join('\n')}`;
}

export const REGIONS = {
  summary,
  bars: () => table(groupsIn('bars'), 'Bar'),
  sleds: () => table(groupsIn('sleds'), 'Machine'),
  smith: () => table(groupsIn('smith'), 'Smith machine'),
  picker,
  counts: () => countBoxes('lb'),
  owned: () => plateBoxes('lb'),
  answer: () => totalHtml(barTotal({ bar: '45', counts: { 45: COUNTS[45] }, unit: 'lb' })),
};

/** data-bw values: "ez lb", "ez kg", "smith middle lb", "smith count", "all count", "checked". */
export function fact(name) {
  const [group, what, unit] = name.split(' ');
  if (group === 'checked') return new Date(`${DATA.rows.map((r) => r.checked).sort()[0]}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  if (group === 'all') return String(DATA.rows.length);
  if (!rowsOf(group).length) throw new Error(`data-bw: no group "${group}"`);
  if (what === 'count') return String(rowsOf(group).length);
  if (what === 'middle') return `${show(middle(group, unit))} ${unit}`;
  if (what === 'lb' || what === 'kg') return `${span(...range(group, what), ' to ')} ${what}`;
  throw new Error(`data-bw: "${name}"`);
}

const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** The questions and answers a visitor sees. */
export const questions = (html) => [...html.split('<section id="faq"')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [plain(q), plain(a)]);

export function fill(html) {
  const out = html
    .replace(/(<!-- bw:(\w+) -->)[\s\S]*?(<!-- \/bw:\2 -->)/g, (_m, open, name, close) => `${open}${REGIONS[name]()}${close}`)
    .replace(/(<span data-bw="([^"]+)">)[^<]*(<\/span>)/g, (_m, open, name, close) => `${open}${fact(name)}${close}`);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions(out).map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) };
  return out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script type="application/ld+json">\n${JSON.stringify(ld, null, 2)}\n</script>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const p of PAGES) {
    const url = new URL(p, ROOT);
    writeFileSync(url, fill(readFileSync(url, 'utf8')));
  }
}

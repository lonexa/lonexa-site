/**
 * /rabbitry-calendar/rabbit-pedigree-template/: the pedigree has the app's own
 * grid, typed text can't become markup, due dates are the gestation
 * calculator's, the footer line can be turned off, and nothing is sent.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { gestation } from '../assets/rabbitry-calendar/gestation.js';
import { DEFAULT_RULES } from '../assets/rabbitry-calendar/domain/rules.js';
import {
  CARD_COUNT, MADE_LINE, SLOTS, cardSheet, dueFor, escapeHtml, gridRows, nextDue, pedigreeIsEmpty, pedigreeSheet, weightText,
} from '../assets/rabbitry-calendar/pedigree-sheet.js';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('rabbitry-calendar/rabbit-pedigree-template/index.html');
const code = read('assets/rabbitry-calendar/pedigree-template.js') + read('assets/rabbitry-calendar/pedigree-sheet.js');
const APP = fileURLToPath(new URL('../lonexa-rabbitry-calendar/', ROOT));
const count = (s, part) => s.split(part).length - 1;
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').trim();

it('has 15 boxes, each with the right parent and name', () => {
  assert.deepEqual([0, 1, 2, 3].map((g) => SLOTS.filter((s) => s.generation === g).length), [1, 2, 4, 8]);
  const label = Object.fromEntries(SLOTS.map((s) => [s.position, s.label]));
  assert.deepEqual([1, 2, 3, 5, 6, 11, 14].map((p) => label[p]),
    ['The rabbit', 'Sire', 'Dam', 'Sire’s dam', 'Dam’s sire', 'Sire’s dam’s dam', 'Dam’s dam’s sire']);
  for (const s of SLOTS.slice(1)) assert.equal(s.role, s.position % 2 ? 'dam' : 'sire');
});

it('the grid fills eight rows in every generation', () => {
  const rows = gridRows();
  assert.deepEqual(rows.map((r) => r.map((c) => c.position)), [[1, 2, 4, 8], [9], [5, 10], [11], [3, 6, 12], [13], [7, 14], [15]]);
  for (const g of [0, 1, 2, 3]) assert.equal(rows.flat().filter((c) => c.generation === g).reduce((n, c) => n + c.span, 0), 8);
});

it('pedigreeHtml.ts is the app’s file byte for byte', { skip: !existsSync(`${APP}src/domain/pedigreeHtml.ts`) && 'app repo not checked out' }, () => {
  assert.equal(read('scripts/rabbitry-calendar/pedigreeHtml.ts'), execFileSync('git', ['show', 'origin/main:src/domain/pedigreeHtml.ts'], { cwd: APP, encoding: 'utf8' }));
});

it('a filled-in pedigree has the same table as the app’s PDF', async () => {
  const { pedigreeHtml } = await import('./rabbitry-calendar/pedigreeHtml.ts');
  const rabbits = Object.fromEntries(SLOTS.map((s) => [s.position, { ear: `A${s.position}`, name: `O'<${s.position}>`, variety: 'Black', weight: `8 ${s.position}` }]));
  const app = pedigreeHtml({
    slots: SLOTS.map((s) => ({ ...s, animal: { earNumber: `A${s.position}`, name: `O'<${s.position}>`, variety: 'Black', weightOz: 128 + s.position, breed: null, rabbitry: null, kind: 'herd' } })),
    rabbitry: 'W & D', subject: { bornOn: '2026-04-18', breed: 'Rex', sex: 'doe' }, printedOn: '2027-01-02',
  });
  const ours = pedigreeSheet({ rabbits, rabbitry: 'W & D', breed: 'Rex', sex: 'doe', born: '2026-04-18' }, { printedOn: '2027-01-02' });
  const table = (h) => h.match(/<table>[\s\S]*<\/table>/)[0];
  assert.equal(table(ours), table(app));
  for (const s of ['Rex · Doe · Born 18 Apr 2026', 'W &amp; D', 'Printed 2 Jan 2027']) assert.ok(ours.includes(s) && app.includes(s), s);
});

it('a blank pedigree has all 15 boxes with lines for each entry, and no date', () => {
  const blank = pedigreeSheet({}, { printedOn: '2027-01-02' });
  assert.equal(count(blank, '<td '), 15);
  for (const l of ['Ear no.', 'Name', 'Variety', 'Weight']) assert.equal(count(blank, `<i>${l}</i>`), 15, l);
  assert.ok(!blank.includes('Printed'));
  assert.ok(pedigreeIsEmpty({ rabbits: { 3: { name: '  ' } } }) && !pedigreeIsEmpty({ rabbits: { 15: { ear: 'X' } } }));
  const one = pedigreeSheet({ rabbits: { 15: { ear: 'X9' } } });
  assert.equal(count(one, '<td '), 15);
  assert.equal(count(one, '<i>Ear no.</i>'), 14);
});

it('typed text never becomes markup, on either sheet', () => {
  assert.equal(escapeHtml(`<b>&"'`), '&lt;b&gt;&amp;&quot;&#39;');
  assert.equal(escapeHtml(undefined), '');
  const bad = '"><img src=x onerror=alert(1)>\'&';
  const every = { ear: bad, name: bad, variety: bad, weight: bad };
  const all = { ...every, breed: bad, sex: bad, born: bad, bred: bad, due: bad, rabbitry: bad };
  const sheets = [pedigreeSheet({ ...all, rabbits: Object.fromEntries(SLOTS.map((s) => [s.position, every])) }), cardSheet(Array(8).fill(all))];
  for (const s of sheets) {
    assert.ok(!s.includes('<img') && !s.includes('"&gt;'), 'unescaped');
    assert.ok(s.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;&#39;&amp;'));
  }
});

it('prints weights as the app does, and leaves the rest as typed', () => {
  for (const [typed, out] of [['8 4', '8 lb 4 oz'], ['8.25', '8 lb 4 oz'], ['9', '9 lb'], ['3.7 kg', '3.7 kg'], ['3 kilos', '3 kilos'], ['850 g', '850 g'], ['12 oz', '12 oz'], ['8lb 4oz', '8 lb 4 oz'], ['', '']]) assert.equal(weightText(typed), out);
});

it('due dates are the gestation calculator’s', () => {
  assert.equal(dueFor('2027-03-18'), '2027-04-18');
  for (const bred of ['2027-03-18', '2028-01-30', '2027-12-20', '2026-10-15']) assert.equal(dueFor(bred), gestation(bred).due);
  for (const bad of ['', undefined, '2027-02-30', 'soon']) assert.equal(dueFor(bad), '');
  const marks = [...page.matchAll(/data-day="due">(\d+)</g)];
  assert.equal(marks.length, 2);
  for (const [, n] of marks) assert.equal(Number(n), DEFAULT_RULES.due.dayOffset);
  assert.ok(page.includes(DEFAULT_RULES.due.sources[0].url));
});

it('a due date follows the breeding day until the breeder types their own', () => {
  assert.equal(nextDue('', '', '2027-03-18'), '2027-04-18');
  assert.equal(nextDue(undefined, undefined, '2027-03-18'), '2027-04-18');
  assert.equal(nextDue('2027-04-18', '2027-03-18', '2027-03-20'), '2027-04-20');
  assert.equal(nextDue('2027-04-18', '2027-03-18', ''), '');
  assert.equal(nextDue('2027-04-17', '2027-03-18', '2027-03-20'), '2027-04-17');
});

it('always prints eight cards, and a buck has no bred or due box', () => {
  assert.equal(CARD_COUNT, 8);
  for (const cards of [[], [{ name: 'Clover' }], Array(12).fill({ name: 'x' })]) assert.equal(count(cardSheet(cards), 'class="card"'), 8);
  const sheet = cardSheet([{ name: 'Duke', sex: 'buck', bred: '2027-03-18', due: '2027-04-18' }, { name: 'Clover', sex: 'doe', bred: '2027-03-18', due: '2027-04-18' }]);
  assert.equal(count(sheet, '<i>Due</i>'), 7);
  assert.equal(count(sheet, '18 Apr 2027'), 1);
});

it('the footer line is on each page once, and the switch takes it off', () => {
  assert.equal(MADE_LINE, 'Made free at lonexa.ai/rabbitry-calendar');
  for (const make of [(o) => pedigreeSheet({}, o), (o) => pedigreeSheet({ rabbits: { 1: { name: 'Clover' } } }, o), (o) => cardSheet([], o)]) {
    assert.equal(count(make({}), MADE_LINE), 1);
    assert.equal(count(make({ madeLine: false }), 'lonexa'), 0);
  }
  const cards = cardSheet([]);
  assert.ok(cards.indexOf(MADE_LINE) > cards.lastIndexOf('class="card"'));
  assert.equal(count(cards.slice(0, cards.indexOf('class="foot"')), 'lonexa'), 0, 'not on a card');
  assert.equal(count(page, 'data-made checked'), 2);
});

it('sends nothing, and has a Clear button for each form', () => {
  assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|document\.cookie|new Image|\b(alert|confirm)\(/);
  assert.doesNotMatch(page, /<form[^>]*\b(action|method)=/);
  for (const part of ['pedigree', 'cards']) assert.ok(page.includes(`data-clear="${part}"`));
  assert.match(page, /no account, and nothing you type is sent anywhere/);
  assert.match(page, /stays in this browser, on this device, until you press Clear/);
});

it('says what the page and the app each do', () => {
  assert.match(page, /one pedigree at a time and doesn&rsquo;t save a herd/);
  assert.match(page, /The pedigree PDF is part of Pro, a one-time US\$9\.99 purchase/);
  assert.match(page, /Is this an official ARBA form\?<\/h3>\s*<p>No\./);
  assert.equal(count(page, 'href="https://play.google.com/'), 1);
  assert.ok(page.includes('utm_campaign%3Drabbitry-calendar-rabbit-pedigree-template"'));
});

it('FAQ structured data matches the visible questions', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  assert.equal(shown.length, 6);
  assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
});

it('is in the sitemap and linked from the app page and the calculator', () => {
  assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/rabbitry-calendar/rabbit-pedigree-template/</loc>'));
  for (const p of ['rabbitry-calendar/index.html', 'rabbitry-calendar/rabbit-gestation-calculator/index.html']) assert.ok(read(p).includes('href="/rabbitry-calendar/rabbit-pedigree-template/'), p);
});

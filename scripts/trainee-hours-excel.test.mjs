/**
 * The downloadable fieldwork tracker: its limits against the app's rules, its
 * sheets and drop-down lists, nothing locked, hidden or run as a macro, and the
 * links to it. trainee-hours-excel-check.mjs checks the sums themselves; it needs
 * LibreOffice, so it isn't part of npm test. Run it whenever the workbook changes.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { CHECKED, LOG_FIRST, LOG_HEAD, LOG_LAST, limit } from './trainee-hours-excel.mjs';
import { RULES } from './trainee-hours/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const buf = readFileSync(new URL('../trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx', import.meta.url));

/** name -> text, from the zip's central directory. */
const files = (() => {
  const out = {};
  let at = buf.readUInt32LE(buf.lastIndexOf(Buffer.from('PK\x05\x06')) + 16);
  while (buf.readUInt32LE(at) === 0x02014b50) {
    const [size, nameLength, extra, comment, local] = [buf.readUInt32LE(at + 20), buf.readUInt16LE(at + 28), buf.readUInt16LE(at + 30), buf.readUInt16LE(at + 32), buf.readUInt32LE(at + 42)];
    const name = buf.toString('utf8', at + 46, at + 46 + nameLength);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    out[name] = (buf.readUInt16LE(at + 10) ? inflateRawSync(data) : data).toString('utf8');
    at += 46 + nameLength + extra + comment;
  }
  return out;
})();
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const strings = [...files['xl/sharedStrings.xml'].matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, '')));
const sheet = (n) => {
  const cells = {};
  for (const [, ref, attrs, inner = ''] of files[`xl/worksheets/sheet${n}.xml`].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const v = /<v>([^<]*)<\/v>/.exec(inner)?.[1];
    cells[ref] = { v: /t="s"/.test(attrs) ? strings[v] : /t="str"/.test(attrs) ? decode(v ?? '') : v === undefined ? '' : Number(v), f: decode(/<f>([^<]*)<\/f>/.exec(inner)?.[1] ?? '') };
  }
  return cells;
};
const [start, log, months, totals] = [1, 2, 3, 4].map(sheet);
const text = (cells) => Object.values(cells).map((c) => `${c.v} ${c.f}`).join('\n');

it('has the four sheets, no macros, and nothing locked or hidden', () => {
  assert.deepEqual([...files['xl/workbook.xml'].matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1]), ['Start here', 'Log', 'Months', 'Totals']);
  assert.ok(!Object.keys(files).some((f) => /vba|macro|externalLink|comments/i.test(f)));
  assert.doesNotMatch(Object.values(files).join('\n'), /sheetProtection|workbookProtection|hidden="1"|state="(hidden|veryHidden)"/);
});

it('every limit is the app\'s, for both sets of rules and both types', () => {
  const rows = { total: (r) => r.totalHours, min: (r) => r.monthMinMinutes / 60, max: (r) => r.monthMaxMinutes / 60, share: (r) => r.supervisionPermille / 1000, contacts: (r) => r.minContacts,
    observations: (r) => r.minObservations ?? 0, observed: (r) => r.minObservationMinutes ?? 0, group: (r) => r.groupMaxPermille / 1000, unrestricted: (r) => r.unrestrictedMinPermille / 1000 };
  assert.deepEqual(Object.keys(rows), Object.keys(limit));
  const head = Number(limit.total.match(/\d+$/)[0]) - 1;
  const columns = { B: ['2022', 'supervised'], C: ['2022', 'concentrated'], D: ['2027', 'supervised'], E: ['2027', 'concentrated'] };
  for (const [c, [set, type]] of Object.entries(columns)) {
    assert.equal(start[`${c}${head}`].v.toLowerCase(), `${set} ${type}`);
    for (const [key, want] of Object.entries(rows)) assert.equal(start[`${c}${limit[key].match(/\d+$/)[0]}`].v, want(RULES[set][type]), `${set} ${type} ${key}`);
  }
  assert.deepEqual([start.B6.v, start.B7.v, start[limit.max.split('!')[1].replace(/\$/g, '')].v], [2027, 'Supervised', 160]);
});

it('says who decides, when the rules were read, and names the app on the first sheet only', () => {
  const words = text(start);
  assert.match(words, /The BACB, not this file, decides whether hours count\./);
  assert.match(words, /not affiliated with, endorsed by or sponsored by/);
  assert.ok(words.includes(new Date(`${CHECKED}T00:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })));
  for (const url of ['bcba-handbook', 'bcba-2027-requirements', 'BCBA-2027-transition-resource']) assert.ok(files['xl/worksheets/_rels/sheet1.xml.rels'].includes(`https://www.bacb.com/${url}`), url);
  assert.equal(words.match(/Trainee Hours, lonexa\.ai\/trainee-hours/g).length, 1);
  for (const cells of [log, months, totals]) assert.doesNotMatch(text(cells), /lonexa|Trainee Hours/i);
  assert.match(log.A1.v, /Leave out client names/);
});

it('the log has its columns, drop-down lists that cover every line once, and formulas on every line', () => {
  assert.deepEqual(LOG_HEAD.map((_, i) => log[`${String.fromCharCode(65 + i)}${LOG_FIRST - 1}`].v), LOG_HEAD);
  const valid = [...files['xl/worksheets/sheet2.xml'].matchAll(/<dataValidation [^>]*sqref="([^"]+)"[^>]*>([\s\S]*?)<\/dataValidation>/g)].map((m) => [m[1], decode(m[2])]);
  const cover = (from, to = from) => `${from}${LOG_FIRST}:${to}${LOG_LAST}`;
  assert.deepEqual(valid.map(([ref]) => ref), [cover('A'), cover('B', 'C'), ...'DEFGH'].map((c) => (c.length === 1 ? cover(c) : c)));
  for (const list of ['Restricted,Unrestricted', 'Independent,Supervised', 'Individual,Group']) assert.ok(valid.some(([, f]) => f.includes(`"${list}"`)), list);
  for (let r = LOG_FIRST; r <= LOG_LAST; r++) for (const c of 'KLMNOPQRS') assert.ok(log[`${c}${r}`].f, `${c}${r}`);
  for (let r = LOG_FIRST; r <= LOG_LAST; r++) for (const c of 'ABCDEFGHIJ') assert.equal(log[`${c}${r}`].v, '', `${c}${r} should be empty`);
});

it('the log page offers the file near the top, and the 2027 rules page links to it', () => {
  const page = read('trainee-hours/fieldwork-log/index.html');
  const link = 'href="/trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx" download';
  assert.ok(page.indexOf(link) > 0 && page.indexOf(link) < page.indexOf('<form'));
  assert.match(page.match(/<title>(.*?)<\/title>/)[1], /Excel/);
  assert.match(page.match(/name="description" content="(.*?)"/)[1], /Excel/);
  assert.ok(read('trainee-hours/bacb-2027-fieldwork-rules/index.html').includes('href="/trainee-hours/fieldwork-log/#excel"'));
});

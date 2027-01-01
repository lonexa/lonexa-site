/**
 * The workout log template on the progressive overload calculator: the spreadsheet's sheets,
 * choices, formulas and saved values, the printable page, and what the page says about them.
 * steady-increment-workout-log-check.mjs checks the sums on full logs; it needs LibreOffice,
 * so it isn't part of npm test. Run it whenever the workbook changes.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { e1rm } from '../assets/steady-increment/engine/rm.js';
import { DIR, EXAMPLES, EXERCISES, LAST, LINES, LOG_HEAD, MARK, WEEKS, exerciseRow } from './steady-increment-workout-log.mjs';

const raw = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
const page = raw(`${DIR}index.html`).toString('utf8');
const section = page.slice(page.indexOf('<h2 id="workout-log">'), page.indexOf('<h2>What the app adds</h2>'));
const buf = raw(`${DIR}workout-log-template.xlsx`);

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
  for (const [, attrs, inner = ''] of files[`xl/worksheets/sheet${n}.xml`].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const type = /\bt="(\w+)"/.exec(attrs)?.[1];
    const v = /<v>([^<]*)<\/v>/.exec(inner)?.[1];
    cells[/\br="([A-Z]+\d+)"/.exec(attrs)[1]] = { type, f: decode(/<f>([^<]*)<\/f>/.exec(inner)?.[1] ?? ''), v: v === undefined ? '' : type === 's' ? strings[Number(v)] : type === 'str' || type === 'e' ? decode(v) : Number(v) };
  }
  return cells;
};
const [how, log, progress, sums] = [1, 2, 3, 4].map(sheet);
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/\s+/g, ' ');

it('has its four sheets, no macros, and nothing locked or hidden', () => {
  assert.deepEqual([...files['xl/workbook.xml'].matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1]), ['How to use', 'Log', 'Progress', 'Sums']);
  assert.ok(!Object.keys(files).some((f) => /vba|macro|externalLink|comments/i.test(f)));
  assert.doesNotMatch(Object.values(files).join('\n'), /sheetProtection|workbookProtection|hidden="1"|state="(hidden|veryHidden)"/);
});

it('starts in lb with kg to choose, and the Log heading follows the choice', () => {
  assert.equal(how.B4.v, 'lb');
  assert.match(decode(files['xl/worksheets/sheet1.xml']), /sqref="B4"[^>]*>\s*<formula1>"lb,kg"/);
  assert.equal(log.D1.f, `"Weight ("&'How to use'!$B$4&")"`);
  // These words, in row 1, are what the app's CSV import looks for.
  assert.deepEqual([...'ABCDEF'].map((c) => log[`${c}1`].v), LOG_HEAD);
});

it('every example line is marked, and the steps say which rows to clear', () => {
  const filled = Object.keys(log).filter((a) => a.startsWith('B') && log[a].v !== '' && a !== 'B1');
  assert.equal(filled.length, EXAMPLES.length);
  for (let r = 2; r <= EXAMPLES.length + 1; r++) assert.equal(log[`F${r}`].v, MARK);
  assert.ok(Object.values(how).some((c) => String(c.v).includes(`rows 2 to ${EXAMPLES.length + 1}`)));
  assert.match(progress.A4.v, new RegExp(`Includes ${EXAMPLES.length} example lines`));
});

it('no formula holds an error, and each uses only functions all three programs have', () => {
  const allowed = new Set('IF IFERROR INDEX ROW TRIM SUBSTITUTE AND OR ISNUMBER SUM INT WEEKDAY ROUND MATCH MAX MAXIFS SMALL COUNTIF COUNTA COUNT MOD'.split(' '));
  let count = 0;
  for (const cells of [how, log, progress, sums]) for (const [a, c] of Object.entries(cells)) {
    assert.notEqual(c.type, 'e', a);
    if (!c.f) continue;
    count++;
    assert.doesNotMatch(c.f, /#REF|#NAME/, a);
    for (const [, name] of c.f.replace(/"[^"]*"/g, '').replaceAll('_xlfn.', '').matchAll(/([A-Z][A-Z0-9.]*)\(/g)) assert.ok(allowed.has(name), `${a}: ${name}`);
  }
  assert.ok(count > LINES * 12);
  assert.ok(sums[`L${LAST}`].f && !sums[`L${LAST + 1}`]?.f);
});

it('the figures it opens with are the app’s', () => {
  const names = [...new Set(EXAMPLES.map((l) => l[1]))];
  const weeks = [...new Set(EXAMPLES.map((l) => +l[0]))];
  names.forEach((name, i) => {
    const r = exerciseRow(i);
    assert.equal(progress[`A${r}`].v, name);
    const check = (c, sets) => {
      const top = [...sets].sort((a, b) => b[3] - a[3] || b[4] - a[4])[0];
      assert.equal(progress[`${c}${r}`].v, `${top[3]} × ${top[4]}`);
      assert.ok(Math.abs(progress[`${c}${r + 1}`].v - Math.max(...sets.map((l) => e1rm(l[3], l[4])))) < 1e-9);
    };
    const mine = EXAMPLES.filter((l) => l[1] === name);
    check('C', mine);
    weeks.forEach((w, k) => check('DEF'[k], mine.filter((l) => +l[0] === w)));
  });
});

it('the printable sheet is one US Letter page', () => {
  const pdf = raw(`${DIR}workout-log-template.pdf`).toString('latin1');
  assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 1);
  assert.match(pdf, /\/MediaBox\s*\[0 0 612 792\]/);
});

it('the page keeps the calculator first, offers both files, and names them in the description', () => {
  assert.match(page.match(/<title>(.*?)<\/title>/)[1], /^Progressive Overload Calculator/);
  const description = page.match(/name="description" content="(.*?)"/)[1];
  assert.match(description, /workout log template/);
  assert.ok(description.length <= 155, String(description.length));
  assert.equal(page.match(/<h[1-6][^>]*>[^<]*workout log template/gi).length, 1);
  assert.ok(page.indexOf('id="po-out"') < page.indexOf('id="workout-log"'));
  for (const type of ['xlsx', 'pdf']) assert.ok(section.includes(`href="/${DIR}workout-log-template.${type}"`), type);
  assert.match(section, new RegExp(`room for ${LINES.toLocaleString('en-US')} sets`));
  assert.ok(Object.values(how).some((c) => String(c.v).includes(`${LINES.toLocaleString('en-US')} sets and ${EXERCISES} exercises`)));
  assert.equal(WEEKS, 12);
});

it('says plainly what wasn’t tested and what the app can and can’t import', () => {
  const words = plain(section);
  assert.match(words, /We haven’t opened it in Excel or Google Sheets/);
  assert.match(words, /can’t open the spreadsheet itself/);
  assert.match(words, /Only the first note for each exercise/);
  assert.doesNotMatch(words, /docs\.google\.com|premium|\bpro\b|upgrade/i);
});

/**
 * The Kentucky state-cuts pages must say exactly what Kentucky Swimming's PDF says.
 *
 *   node --test scripts/cut-chaser-kentucky.test.mjs
 *
 * 1. data/cut-chaser/kentucky-2026-27.csv is the PDF's text layer
 *    (data/cut-chaser/kentucky-2026-27-pdf.txt), cell for cell, read here by
 *    the test's own parser. The one printed typo is the only cell allowed to
 *    differ in shape, and only as data/cut-chaser-kentucky.json records it.
 * 2. Every number on every page is re-derived from those files (and USA
 *    Swimming's cuts from Cut Chaser's CSV, compared by Cut Chaser's own
 *    time.ts and cuts.ts) and must match what the page prints. A time-shaped
 *    number that is not marked with where it came from fails the test.
 * 3. Each age-group page carries every row of its age group, girls and boys,
 *    in all three courses.
 * 4. The pages on disk are what the generator writes now; each has FAQPage
 *    data matching its visible questions, a Play link tagged with its own path,
 *    the source PDF, a "last checked" date and a not-affiliated line; the
 *    USA Swimming times index links here, and the sitemap lists every page.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { allPages, BASE, DATA, LEVELS } from './cut-chaser-kentucky.mjs';
import * as T from './cut-chaser/time.ts';
import * as C from './cut-chaser/cuts.ts';
import { formatDate } from './cut-chaser/age.ts';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const PDF_TEXT = read('data/cut-chaser/kentucky-2026-27-pdf.txt');
const KY_CSV = read('data/cut-chaser/kentucky-2026-27.csv');
const US_CSV = read('data/cut-chaser/standards-citations.csv');

// ---------------------------------------------------------------- the test's own reading of the sources

/** "00:37.59" → 3759, "03.10.19" → null (not a well-formed PDF time). */
const pdfCs = (s) => {
  const m = s.match(/^(\d\d):(\d\d)\.(\d\d)$/);
  return m ? (Number(m[1]) * 60 + Number(m[2])) * 100 + Number(m[3]) : null;
};

/** Every cell of the PDF text: { ag, g, line, course, text } */
const PDF_CELLS = (() => {
  const cells = [];
  const AG = { 'Female 10 & Under': '10U', 'Female 11-12': '11-12', 'Female 13-14': '13-14', 'Senior Female': 'SR' };
  let ag = null;
  for (const raw of PDF_TEXT.split('\n')) {
    const l = raw.trim();
    const head = Object.keys(AG).find((k) => l.startsWith(k));
    if (head) {
      ag = AG[head];
      continue;
    }
    const tokens = l.split(/\s+/);
    if (!tokens[0] || !/[SLY]$/.test(tokens[0]) || !/^\d/.test(tokens[0])) continue;
    const timeTok = (t) => /^\d\d[:.]\d\d\.\d\d[SLYl]$/.test(t);
    const left = [];
    let i = 0;
    while (timeTok(tokens[i])) left.push(tokens[i++]);
    const label = [];
    while (i < tokens.length && !timeTok(tokens[i])) label.push(tokens[i++]);
    const right = tokens.slice(i);
    assert.ok(right.every(timeTok), `unparsed PDF line: ${l}`);
    const line = label.join(' ').toLowerCase();
    for (const [g, side] of [['F', left], ['M', right]])
      for (const tok of side) cells.push({ ag, g, line, course: { S: 'scm', L: 'lcm', Y: 'scy' }[tok.at(-1).toUpperCase()], text: tok });
  }
  return cells;
})();

const KY = new Map();
{
  const [head, ...lines] = KY_CSV.trim().split('\n');
  assert.equal(head, 'age_group,gender,event,course,time,pdf_text');
  for (const l of lines) {
    const [ag, g, ev, c, time, pdf] = l.split(',');
    assert.ok(!KY.has(`${ag}|${g}|${ev}|${c}`), `duplicate row ${l}`);
    KY.set(`${ag}|${g}|${ev}|${c}`, { ag, g, ev, c, time, pdf });
  }
}
const US = new Map();
{
  const [head, ...lines] = US_CSV.trim().split('\n');
  const cols = head.split(',');
  for (const l of lines) {
    const c = l.split(',');
    US.set(c.slice(0, 4).join('|'), Object.fromEntries(cols.map((k, i) => [k, c[i]])));
  }
}
const kyCs = (key) => {
  const r = KY.get(key);
  assert.ok(r, `no Kentucky row ${key}`);
  return T.parseTime(r.time);
};
const usCut = (key) => {
  const [c, ag, g, ev, lvl] = key.split('|');
  const r = US.get(`${c}|${ag}|${g}|${ev}`);
  assert.ok(r && LEVELS.includes(lvl), `no USA Swimming cut ${key}`);
  return r[lvl];
};
const refCs = (ref) => {
  const [kind, rest] = ref.split(':');
  return kind === 'ky' ? kyCs(rest) : T.parseTime(usCut(rest));
};
const levelOf = (key) => {
  const [ag, g, ev, c] = key.split('|');
  const r = US.get(`${c}|${ag}|${g}|${ev}`);
  assert.ok(r, `no USA Swimming row to compare ${key}`);
  const cuts = LEVELS.map((name) => ({ name, cs: T.parseTime(r[name]), kind: 'national' }));
  return C.standing(kyCs(key), cuts).made?.name ?? 'below B';
};

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html) =>
  unescape(
    html
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&rsquo;/g, '’')
      .replace(/&ldquo;/g, '“')
      .replace(/&rdquo;/g, '”')
      .replace(/&ndash;/g, '–')
      .replace(/&mdash;/g, '—')
      .replace(/&rarr;/g, '→')
      .replace(/&larr;/g, '←')
      .replace(/&middot;/g, '·')
      .replace(/&copy;/g, '©'),
  )
    .replace(/\s+/g, ' ')
    .trim();
const TIMEISH = /(?<![\d.:$])\d{1,2}:\d{2}\.\d{2}(?!\d)|(?<![\d.:$])\d{1,3}\.\d{2}(?![\d.])/g;

const pages = allPages().map((p) => ({ ...p, disk: read(`${p.dir}index.html`) }));
const bodyOf = (html) => html.split('<body>')[1];

// ---------------------------------------------------------------- 1. the CSV is the PDF

describe('the stored CSV is the PDF text, cell for cell', () => {
  it('the PDF text is the 2026-2027 sheet, with the dates the data file gives', () => {
    assert.match(PDF_TEXT, /2026 - 2027 LCM & SCY KY SWIMMING CHAMPIONSHIP TIME/);
    assert.match(PDF_TEXT, /LCM Qualifying Period – July 15, 2026, through July 11, 2027/);
    assert.match(PDF_TEXT, /SCY Qualifying Period March 19, 2026, through March 8, 2027/);
    assert.ok(PDF_TEXT.includes(DATA.source.revised_as_printed));
    assert.deepEqual(DATA.source.lcm_period, ['2026-07-15', '2027-07-11']);
    assert.deepEqual(DATA.source.scy_period, ['2026-03-19', '2027-03-08']);
    assert.equal(DATA.source.revised, '2026-08-13');
  });

  it('316 cells: 10 & under 32 (no LCM 100 IM), 42 for every other age group and gender', () => {
    assert.equal(PDF_CELLS.length, 316);
    assert.equal(KY.size, 316);
    const n = {};
    for (const c of PDF_CELLS) n[`${c.ag}|${c.g}`] = (n[`${c.ag}|${c.g}`] ?? 0) + 1;
    assert.deepEqual(n, { '10U|F': 32, '10U|M': 32, '11-12|F': 42, '11-12|M': 42, '13-14|F': 42, '13-14|M': 42, 'SR|F': 42, 'SR|M': 42 });
  });

  it('every PDF cell is one CSV row with the same time, and the event split right for its course', () => {
    const used = new Set();
    for (const cell of PDF_CELLS) {
      const [dists, stroke] = [cell.line.split(' ')[0].split('/'), cell.line.split(' ')[1]];
      const dist = dists.length === 1 ? dists[0] : cell.course === 'scy' ? dists[1] : dists[0];
      const key = `${cell.ag}|${cell.g}|${dist} ${stroke}|${cell.course}`;
      const row = KY.get(key);
      assert.ok(row, `PDF cell ${cell.text} has no CSV row ${key}`);
      assert.equal(row.pdf, cell.text.replace(/l$/, 'L'), `${key}: pdf_text`);
      const fix = DATA.corrections.find((x) => x.row === key.split('|').join(','));
      const cs = pdfCs(cell.text.slice(0, -1));
      if (cs === null) {
        assert.ok(fix, `${key}: ${cell.text} is not a well-formed time and has no recorded correction`);
        assert.equal(fix.pdf_text, cell.text);
        assert.equal(T.parseTime(row.time), T.parseTime(fix.read_as));
        assert.equal(cell.text.replace(/\./, ':').slice(0, -1), `0${fix.read_as}`, 'the correction only swaps the full stop for a colon');
      } else {
        assert.ok(!fix, `${key}: a correction is recorded for a well-formed time`);
        assert.equal(T.parseTime(row.time), cs, `${key}: CSV ${row.time} vs PDF ${cell.text}`);
        assert.equal(row.time, T.formatTime(cs), `${key}: CSV time is written the way Cut Chaser prints it`);
      }
      used.add(key);
    }
    assert.equal(used.size, KY.size, 'every CSV row comes from a PDF cell');
  });

  it('exactly one printed typo, recorded', () => {
    assert.equal(DATA.corrections.length, 1);
    assert.equal(PDF_CELLS.filter((c) => pdfCs(c.text.slice(0, -1)) === null).length, 1);
  });
});

// ---------------------------------------------------------------- 2. every number on the pages

describe('every number on every page comes from the stored source', () => {
  const SPAN = /<span\b([^>]*\bdata-(ky|us|kygap|kylevel|kycount|kyshare|pdftext)="([^"]+)"[^>]*)>([\s\S]*?)<\/span>/g;
  let total = 0;
  const levelsBy = (ags) => {
    const n = {};
    for (const r of KY.values()) if (ags.includes(r.ag) && r.c !== 'scm') {
      const v = levelOf(`${r.ag}|${r.g}|${r.ev}|${r.c}`);
      n[v] = (n[v] ?? 0) + 1;
    }
    return n;
  };
  for (const p of pages) {
    it(p.dir, () => {
      const body = bodyOf(p.disk);
      let marks = 0;
      for (const [, , kind, raw, inner] of body.matchAll(SPAN)) {
        const v = unescape(raw);
        const shown = text(inner);
        let want;
        if (kind === 'ky') want = T.formatTime(kyCs(v));
        else if (kind === 'us') want = usCut(v);
        else if (kind === 'kygap') {
          const [a, b] = v.split('~');
          want = T.formatGap(refCs(a) - refCs(b));
        } else if (kind === 'kylevel') want = levelOf(v);
        else if (kind === 'kycount') {
          const [ag, lvl] = v.split('|');
          want = String(levelsBy([ag])[lvl]);
        } else if (kind === 'kyshare') {
          const n = levelsBy(['10U', '11-12', '13-14']);
          const all = Object.values(n).reduce((a, b) => a + b, 0);
          assert.ok(n.BB * 2 > all, 'the page says most cuts sit at BB');
          want = `${n[v]} of ${all}`;
        } else if (kind === 'pdftext') want = KY.get(v.split(',').join('|')).pdf;
        assert.equal(shown, want, `${p.dir}: data-${kind}="${v}"`);
        marks++;
      }
      assert.ok(marks >= 20, `${p.dir}: only ${marks} marked numbers`);
      total += marks;
      const rest = text(body.replace(/<script[\s\S]*?<\/script>/g, '').replace(SPAN, ' ')).replace(/US\$\d+\.\d\d/g, '');
      assert.deepEqual(rest.match(TIMEISH) ?? [], [], `${p.dir}: time-shaped numbers not taken from the source`);
      assert.equal((p.title + p.description).match(TIMEISH), null, `${p.dir}: a time in the title or description`);
    });
  }
  it('checked hundreds of numbers', () => assert.ok(total > 500, `${total}`));

  it('the hub example sits between the national BB and A, as the hub says', () => {
    const k = refCs('ky:10U|F|50 free|scy');
    assert.ok(refCs('us:scy|10U|F|50 free|BB') > k && k > refCs('us:scy|10U|F|50 free|A'));
  });
});

// ---------------------------------------------------------------- 3. the age-group pages are complete

describe('the age-group pages', () => {
  const DIRS = { '10U': '10-under', '11-12': '11-12', '13-14': '13-14', SR: 'senior' };
  for (const [ag, slug] of Object.entries(DIRS)) {
    it(`${slug}: every row of the sheet, girls and boys, all three courses`, () => {
      const p = pages.find((x) => x.dir === `${BASE}${slug}/`);
      assert.ok(p, `no page for ${ag}`);
      const rows = [...KY.values()].filter((r) => r.ag === ag);
      assert.ok(rows.length >= 64);
      for (const r of rows) assert.ok(p.disk.includes(`data-ky="${ag}|${r.g}|${r.ev}|${r.c}">${T.formatTime(T.parseTime(r.time))}</span>`), `${slug}: ${r.g} ${r.ev} ${r.c}`);
    });
  }
  it('the typo is marked with an asterisk and explained', () => {
    const p = pages.find((x) => x.dir === `${BASE}11-12/`);
    assert.ok(p.disk.includes('data-ky="11-12|F|200 fly|lcm">3:10.19</span><a href="#pdf-typo">*</a>'));
    assert.ok(p.disk.includes('id="pdf-typo"'));
  });
});

// ---------------------------------------------------------------- 4. page furniture

describe('the pages', () => {
  it('on disk are exactly what the generator writes', () => {
    for (const p of pages) assert.equal(p.disk, p.html, `${p.dir} is stale or was edited by hand; re-run scripts/cut-chaser-kentucky.mjs`);
  });

  for (const p of pages) {
    it(`${p.dir}: FAQ data, Play link, source, last-checked date and not-affiliated note`, () => {
      const ld = JSON.parse(p.disk.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(ld['@type'], 'FAQPage');
      const faq = p.disk.split('<h2>Questions</h2>')[1].split('</div>')[0];
      const qs = [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.ok(qs.length >= 3);
      assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), qs);

      const slug = p.dir.replace(/\/$/, '').split('/').join('-');
      assert.ok(p.disk.includes(`href="https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${slug}"`), `${p.dir}: Play link not tagged ${slug}`);
      assert.ok(p.disk.includes(`href="${DATA.source.pdf}"`), 'links the Kentucky PDF');
      assert.ok(p.disk.includes(`href="${DATA.source.page}"`), 'links Kentucky Swimming’s time standards page');
      assert.ok(text(p.disk).includes(`last checked ${formatDate(DATA.checked)}`), 'last checked date');
      assert.ok(p.disk.includes('not affiliated with or endorsed by Kentucky Swimming'), 'not-affiliated line');
      assert.ok(!/<img\b/i.test(p.disk), 'no images, so no logo');
      assert.ok(!/official (times|standards|cuts)/i.test(p.disk), 'never claims to be official');
      assert.ok(!/adsbygoogle|googletagmanager|gtag\(|analytics|amzn|amazon\.com|tag=/.test(p.disk), 'no tracking or affiliate code');
    });
  }

  it('the USA Swimming times index links to the Kentucky page', () => {
    assert.ok(read('cut-chaser/times/index.html').includes(`href="/${BASE}"`));
  });

  it('every Kentucky page is in the sitemap', () => {
    const sm = read('sitemap.xml');
    for (const p of pages) assert.ok(sm.includes(`<loc>https://lonexa.ai/${p.dir}</loc>`), `${p.dir} not in sitemap.xml`);
  });

  it('no two pages are near-duplicates (shared 6-word runs outside the tables and boilerplate)', () => {
    const shingles = (p) => {
      const body = bodyOf(p.disk)
        .replace(/<table[\s\S]*?<\/table>/g, ' ')
        .replace(/<h2>Track it in Cut Chaser<\/h2>[\s\S]*?<h2>Questions<\/h2>/, ' ')
        .replace(/<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/g, ' ');
      const w = text(body).toLowerCase().split(/\s+/);
      const s = new Set();
      for (let i = 0; i + 6 <= w.length; i++) s.add(w.slice(i, i + 6).join(' '));
      return s;
    };
    const sets = pages.map((p) => [p.dir, shingles(p)]);
    for (let i = 0; i < sets.length; i++)
      for (let j = i + 1; j < sets.length; j++) {
        const [a, sa] = sets[i];
        const [b, sb] = sets[j];
        let common = 0;
        for (const x of sa) if (sb.has(x)) common++;
        const jac = common / (sa.size + sb.size - common);
        assert.ok(jac < 0.5, `${a} and ${b} share ${Math.round(jac * 100)}% of their text`);
      }
  });
});

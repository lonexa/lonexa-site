/**
 * The Cut Chaser time-standards pages must say exactly what Cut Chaser's rules say.
 *
 *   node --test scripts/cut-chaser-times.test.mjs
 *
 * 1. data/cut-chaser/standards-citations.csv and scripts/cut-chaser/*.ts are
 *    byte-for-byte the app's (lonexa-cut-chaser, origin/main), when that
 *    repository is next to this one.
 * 2. Every number on every page is re-derived from the app's CSV (and the app's
 *    own time/age/cuts code) and must match what the page prints. A time-shaped
 *    number that is not marked with where it came from fails the test, so a
 *    hand-typed or mistyped time can't get onto a page.
 * 3. Every table page carries every SCY and LCM row of its age group and gender,
 *    with the PDF page the CSV gives.
 * 4. The pages on disk are what the generator writes now; each has FAQPage data
 *    matching its visible questions, a Play link tagged with its own path, the
 *    licensing rules (USA Swimming named and linked, not-affiliated line, no
 *    logo, nothing from SWIMS), and no two pages are near-duplicates.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { allPages, LEVELS } from './cut-chaser-times.mjs';
import * as vendoredTime from './cut-chaser/time.ts';
import * as vendoredAge from './cut-chaser/age.ts';
import * as vendoredCuts from './cut-chaser/cuts.ts';

const ROOT = new URL('../', import.meta.url);
const APP_DIR = fileURLToPath(new URL('../lonexa-cut-chaser/', ROOT));
const HAVE_APP = existsSync(`${APP_DIR}rules/standards-citations.csv`);
const DATA = JSON.parse(readFileSync(new URL('data/cut-chaser-times.json', ROOT), 'utf8'));

const appShow = (path) => execFileSync('git', ['-C', APP_DIR, 'show', `origin/main:${path}`], { encoding: 'utf8' });
/** The app's own CSV and code when it is checked out next door; otherwise the verified copies. */
const CSV = HAVE_APP ? appShow('rules/standards-citations.csv') : readFileSync(new URL('data/cut-chaser/standards-citations.csv', ROOT), 'utf8');
const T = HAVE_APP ? await import(`${APP_DIR}src/domain/time.ts`) : vendoredTime;
const A = HAVE_APP ? await import(`${APP_DIR}src/domain/age.ts`) : vendoredAge;
const C = HAVE_APP ? await import(`${APP_DIR}src/domain/cuts.ts`) : vendoredCuts;

// The test's own reading of the CSV (not the generator's).
const RULES = new Map();
{
  const [head, ...lines] = CSV.trim().split('\n');
  const cols = head.split(',');
  assert.deepEqual(cols, ['course', 'age_group', 'gender', 'event', 'B', 'BB', 'A', 'AA', 'AAA', 'AAAA', 'source_page', 'source_url']);
  for (const line of lines) {
    const c = line.split(',');
    RULES.set(c.slice(0, 4).join('|'), Object.fromEntries(cols.map((k, i) => [k, c[i]])));
  }
  assert.equal(RULES.size, 482, 'the app ships 482 rows');
}
const ruleCut = (key) => {
  const [c, ag, g, ev, lvl] = key.split('|');
  const r = RULES.get(`${c}|${ag}|${g}|${ev}`);
  assert.ok(r, `no rules row for ${key}`);
  assert.ok(LEVELS.includes(lvl), `bad level in ${key}`);
  return r[lvl];
};
const refCs = (ref) => {
  const parts = ref.split('|');
  const plus = parts.length === 6 ? Number(parts[5]) : 0;
  assert.ok(Number.isInteger(plus) && Math.abs(plus) <= 100, `example offsets stay within a second of a cut: ${ref}`);
  return T.parseTime(ruleCut(parts.slice(0, 5).join('|'))) + plus;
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
/** Anything that looks like a swim time or a gap: 32.09, 1:05.32, 0.14. */
const TIMEISH = /(?<![\d.:$])\d{1,2}:\d{2}\.\d{2}(?!\d)|(?<![\d.:$])\d{1,3}\.\d{2}(?![\d.])/g;

const pages = allPages().map((p) => ({ ...p, disk: readFileSync(new URL(`${p.dir}index.html`, ROOT), 'utf8') }));
const bodyOf = (html) => html.split('<body>')[1];

describe('the copies are the app’s', () => {
  const files = [
    ['data/cut-chaser/standards-citations.csv', 'rules/standards-citations.csv'],
    ...['time', 'age', 'events', 'cuts'].map((f) => [`scripts/cut-chaser/${f}.ts`, `src/domain/${f}.ts`]),
  ];
  for (const [ours, theirs] of files) {
    it(`${ours} matches lonexa-cut-chaser origin/main:${theirs} byte for byte`, { skip: !HAVE_APP && 'app repo not checked out' }, () => {
      assert.equal(readFileSync(new URL(ours, ROOT), 'utf8'), appShow(theirs), `${ours} has drifted from the app; copy it over and re-run the generator`);
    });
  }
});

describe('every number on every page comes from the rules', () => {
  const SPAN = /<span\b([^>]*\bdata-(cut|gap|time|age|group|standing)="([^"]+)"[^>]*)>([\s\S]*?)<\/span>/g;
  let total = 0;
  for (const p of pages) {
    it(p.dir, () => {
      const body = bodyOf(p.disk);
      let marks = 0;
      for (const [, , kind, raw, inner] of body.matchAll(SPAN)) {
        const v = unescape(raw);
        const shown = text(inner);
        let want;
        if (kind === 'cut') want = ruleCut(v);
        else if (kind === 'time') want = T.formatTime(refCs(v));
        else if (kind === 'gap') {
          const [a, b] = v.split('~');
          want = T.formatGap(refCs(a) - refCs(b));
        } else if (kind === 'age') {
          const [birth, on] = v.split('~');
          want = String(A.ageOn(birth, on));
        } else if (kind === 'group') {
          const [birth, on] = v.split('~');
          want = A.AGE_GROUP_LABEL[A.ageGroupFor(A.ageOn(birth, on))];
        } else if (kind === 'standing') {
          const [ref, table, field] = v.split('~');
          const [c, ag, g, ev] = table.split('|');
          const r = RULES.get(`${c}|${ag}|${g}|${ev}`);
          const cuts = LEVELS.map((name) => ({ name, cs: T.parseTime(r[name]), kind: 'national' }));
          const s = C.standing(refCs(ref), cuts);
          want = s[field]?.name ?? 'no cut yet';
        }
        assert.equal(shown, want, `${p.dir}: data-${kind}="${v}"`);
        marks++;
      }
      assert.ok(marks >= 10, `${p.dir}: only ${marks} marked numbers`);
      total += marks;

      // Nothing time-shaped may be left once the marked numbers are taken out.
      const rest = text(body.replace(/<script[\s\S]*?<\/script>/g, '').replace(SPAN, ' ')).replace(/US\$\d+\.\d\d/g, '');
      assert.deepEqual(rest.match(TIMEISH) ?? [], [], `${p.dir}: time-shaped numbers not taken from the rules`);
      // Titles and descriptions carry no times at all (they are not marked).
      assert.equal((p.title + p.description).match(TIMEISH), null, `${p.dir}: a time in the title or description`);
    });
  }
  it('checked thousands of numbers', () => assert.ok(total > 2000, `${total}`));
});

describe('the table pages', () => {
  const tablePages = pages.filter((p) => /\/(girls|boys)-[\d-]+(under)?\/$/.test(p.dir));
  it('there are ten: five age groups, girls and boys', () => assert.equal(tablePages.length, 10));
  const AGE = { '10-under': '10U', '11-12': '11-12', '13-14': '13-14', '15-16': '15-16', '17-18': '17-18' };
  for (const p of tablePages) {
    it(`${p.dir}: every SCY and LCM row of the rules, with its PDF page`, () => {
      const [, gs, as] = p.dir.match(/\/(girls|boys)-([\w-]+)\/$/);
      const g = gs === 'girls' ? 'F' : 'M';
      const ag = AGE[as];
      for (const course of ['scy', 'lcm']) {
        const rows = [...RULES.values()].filter((r) => r.course === course && r.age_group === ag && r.gender === g);
        assert.ok(rows.length >= 11);
        for (const r of rows)
          for (const l of LEVELS) assert.ok(p.disk.includes(`data-cut="${course}|${ag}|${g}|${r.event}|${l}">${r[l]}</span>`), `${p.dir}: ${course} ${r.event} ${l}`);
        const pagesCited = [...new Set(rows.map((r) => r.source_page))].join(', ');
        const label = course === 'scy' ? 'short course yards' : 'long course meters';
        assert.match(p.disk, new RegExp(`${label} \\([^)]*\\)\\. USA Swimming PDF page ${pagesCited}\\.</p>`));
      }
      assert.ok(!p.disk.includes('|scm|') && !/data-cut="scm/.test(p.disk), 'SCM is not on the pages');
    });
  }
});

describe('claims that come from the table', () => {
  it('in every SCY and LCM event the step from A to AA is smaller than from BB to A (what-is-an-aa-time says so)', () => {
    for (const r of RULES.values()) {
      if (r.course === 'scm') continue;
      const [bb, a, aa] = ['BB', 'A', 'AA'].map((l) => T.parseTime(r[l]));
      assert.ok(a - aa < bb - a, `${r.course} ${r.age_group} ${r.gender} ${r.event}`);
    }
  });
  it('every row is B slowest to AAAA fastest', () => {
    for (const r of RULES.values()) {
      const cs = LEVELS.map((l) => T.parseTime(r[l]));
      for (let i = 1; i < cs.length; i++) assert.ok(cs[i] < cs[i - 1], `${r.course} ${r.age_group} ${r.gender} ${r.event}`);
    }
  });
});

describe('the pages', () => {
  it('on disk are exactly what the generator writes', () => {
    for (const p of pages) assert.equal(p.disk, p.html, `${p.dir} is stale or was edited by hand; re-run scripts/cut-chaser-times.mjs`);
  });

  it('every explainer has a real search query with volume behind it', () => {
    const explainers = pages.filter((p) => !/\/(girls|boys)-/.test(p.dir) && p.dir !== 'cut-chaser/times/');
    assert.equal(explainers.length, 8);
    for (const p of explainers) {
      const slug = p.dir.split('/').at(-2);
      const qs = DATA.queries[slug];
      assert.ok(qs && qs.some((q) => q.volume > 0), `${slug}: no query with volume`);
    }
  });

  for (const p of pages) {
    it(`${p.dir}: FAQ data, Play link, sources and licensing rules`, () => {
      const ld = JSON.parse(p.disk.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(ld['@type'], 'FAQPage');
      const faq = p.disk.split('<h2>Questions</h2>')[1].split('</div>')[0];
      const qs = [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.ok(qs.length >= 3);
      assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), qs);

      const slug = p.dir.replace(/\/$/, '').split('/').join('-');
      assert.ok(p.disk.includes(`href="https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser&amp;listing=time-standards&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${slug}"`), `${p.dir}: Play link not tagged ${slug}`);

      // STANDARDS-LICENSING.md
      assert.ok(p.disk.includes('href="https://www.usaswimming.org/times/popular-resources/time-standards"'), 'links USA Swimming’s own page');
      assert.ok(p.disk.includes('href="https://www.usaswimming.org/docs/default-source/timesdocuments/time-standards/2025/2028-motivational-standards-age-group.pdf"'), 'links the PDF');
      assert.ok(p.disk.includes('dated 10/10/2025'), 'shows the PDF date');
      assert.ok(p.disk.includes('not affiliated with or endorsed by USA Swimming'), 'not-affiliated line');
      assert.ok(!/<img\b/i.test(p.disk), 'no images, so no logo');
      assert.ok(!/official (times|standards|cuts)|endorsed by USA Swimming\b(?<!not affiliated with or endorsed by USA Swimming)/i.test(p.disk.replace(/not affiliated with or endorsed by USA Swimming/g, '')), 'never claims to be official');
      assert.ok(!/swims\.usaswimming|times search|data\.usaswimming|meet mobile/i.test(p.disk), 'nothing from SWIMS or results feeds');
      assert.ok(!/adsbygoogle|googletagmanager|gtag\(|analytics|amzn|amazon\.com|tag=/.test(p.disk), 'no tracking or affiliate code');
    });
  }

  it('no two pages are near-duplicates (shared 6-word runs outside the tables and boilerplate)', () => {
    const shingles = (p) => {
      const body = bodyOf(p.disk)
        .replace(/<table>[\s\S]*?<\/table>/g, ' ')
        .replace(/<h2>Track it in Cut Chaser<\/h2>[\s\S]*?<h2>Questions<\/h2>/, ' ')
        .replace(/<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/g, ' ');
      const w = text(body).toLowerCase().split(/\s+/);
      const s = new Set();
      for (let i = 0; i + 6 <= w.length; i++) s.add(w.slice(i, i + 6).join(' '));
      return s;
    };
    const sets = pages.map((p) => [p.dir, shingles(p)]);
    let worst = 0;
    for (let i = 0; i < sets.length; i++)
      for (let j = i + 1; j < sets.length; j++) {
        const [a, sa] = sets[i];
        const [b, sb] = sets[j];
        let common = 0;
        for (const x of sa) if (sb.has(x)) common++;
        const jac = common / (sa.size + sb.size - common);
        worst = Math.max(worst, jac);
        assert.ok(jac < 0.5, `${a} and ${b} share ${Math.round(jac * 100)}% of their text`);
      }
  });
});

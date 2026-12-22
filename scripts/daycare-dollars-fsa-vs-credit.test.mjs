/**
 * /daycare-dollars/fsa-vs-child-care-credit/: the math, the figures printed on
 * the page, and the page's promises.
 *
 *   node --test scripts/daycare-dollars-fsa-vs-credit.test.mjs
 *
 * The expected answers were worked out by hand from the 2026 Form 2441, its
 * instructions and the tax tables in Rev. Proc. 2025-32 and 2026-35. The sweep
 * checks the calculator against a second, line-by-line Form 2441 written here,
 * with the IRS's own rate table, sharing no code with the calculator.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { TAX_YEARS, compare, incomeTax, topRate, verdict } from '../assets/daycare-dollars/fsa-vs-credit.js';
import { creditRate } from '../assets/daycare-dollars/domain/engine.js';
import * as R from './daycare-dollars/rules.ts';
import { FILES, browserFile } from './daycare-dollars-fsa-vs-credit.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const html = read('daycare-dollars/fsa-vs-child-care-credit/index.html');
const js = read('assets/daycare-dollars/fsa-vs-credit.js');

const BASE = { year: 2027, filing: 'mfj', kids: 2, income: '120000', care: '12000', pay: '70000', other: '50000', fsa: '7500', planMax: '', rate: '' };
const run = (o) => compare({ ...BASE, ...o });
const near = (cents, dollars, what) => assert.ok(Math.abs(cents - dollars * 100) < 0.6, `${what}: got ${cents / 100}, expected ${dollars}`);

describe('worked out by hand', () => {
  it('middle income, two children, FSA at the limit (example 1)', () => {
    // Taxable 120,000 - 33,200 = 86,800: 12% bracket. Tax 2,560 + 12% x 61,200 = 9,904.
    // FSA: 7,500 x 12% = 900, plus 7,500 x 7.65% = 573.75. Credit: 6,000 x .35. Cap left: 6,000 - 7,500 -> 0.
    const r = run({});
    near(incomeTax(2027, 'mfj', 12_000_000), 9_904, 'tax');
    near(r.yours.incomeTaxSaved, 900, 'income tax');
    near(r.yours.payrollSaved, 573.75, 'payroll');
    near(r.yours.fsaSaving, 1_473.75, 'FSA only');
    near(r.creditOnly.credit, 2_100, 'credit only');
    near(r.yours.credit, 0, 'credit left');
    near(r.best.total, 2_100, 'best');
    assert.equal(r.kind, 'credit');
  });

  it('one child, FSA at the limit (example 2)', () => {
    // Taxable 146,800: 22%. FSA 1,650 + 573.75. Line 8 at 180,000 is .27 (178,000 to 182,000): 3,000 x .27 = 810.
    const r = run({ kids: 1, income: '180000', pay: '100000', other: '80000', care: '10000' });
    near(r.yours.fsaSaving, 2_223.75, 'FSA only');
    near(r.creditOnly.credit, 810, 'credit only');
    assert.equal(r.kind, 'fsa');
  });

  it('low income: the credit stops at the tax owed, before and after the FSA', () => {
    // 2026 head of household, 30,000: taxable 5,850, tax 585. Line 8 is .42: 3,000 x .42 = 1,260, cut to 585.
    // With 2,000 in the FSA: AGI 28,000, tax 385, saved 200 + 153. Cap left 1,000 x .43 = 430, cut to 385.
    const r = run({ year: 2026, filing: 'hoh', kids: 1, income: '30000', pay: '30000', care: '5000', fsa: '2000' });
    near(r.creditOnly.credit, 585, 'credit only');
    near(r.yours.fsaSaving, 353, 'FSA only');
    near(r.yours.credit, 385, 'credit left');
    near(r.yours.total, 738, 'both');
    assert.ok(r.creditOnly.creditCut && r.lowTax);
  });

  it('high income: pay above the Social Security limit saves only Medicare tax', () => {
    // 2026 joint, 450,000: taxable 417,800, 32%. 7,500 x 32% = 2,400, plus 7,500 x 1.45% = 108.75. Credit 6,000 x .20.
    const r = run({ year: 2026, income: '450000', pay: '300000', other: '150000', care: '20000' });
    near(r.yours.fsaSaving, 2_508.75, 'FSA only');
    near(r.creditOnly.credit, 1_200, 'credit only');
    assert.equal(r.kind, 'fsa');
    assert.equal(r.lowTax, false);
  });

  it('one parent with low pay: the limit applies to the FSA and the credit', () => {
    // 2026 joint, pay 80,000 and 2,000, 5,000 in the FSA. Line 20: 2,000 tax free, line 26: 3,000 taxed.
    // Saved 2,000 x 12% + 2,000 x 7.65% = 393. Line 29: 4,000; line 6: smallest of 4,000, 2,000 -> 2,000 x .35 = 700.
    const r = run({ year: 2026, income: '82000', pay: '80000', other: '2000', care: '9000', fsa: '5000' });
    assert.equal(r.yours.excluded, 200_000);
    assert.equal(r.yours.taxed, 300_000);
    near(r.yours.fsaSaving, 393, 'FSA only');
    near(r.creditOnly.credit, 700, 'credit only');
    near(r.yours.total, 1_093, 'both');
  });

  it('married filing separately: half the FSA limit and no credit', () => {
    // 2026, 70,000: taxable 53,900. 3,500 x 22% + 250 x 12% = 800, plus 3,750 x 7.65% = 286.875.
    const r = run({ year: 2026, filing: 'mfs', kids: 1, income: '70000', pay: '70000', other: '60000', care: '8000', fsa: '3750' });
    near(r.yours.fsaSaving, 1_086.875, 'FSA only');
    assert.equal(r.creditOnly.credit, 0);
    assert.equal(run({ filing: 'mfs', fsa: '7500' }).typed, R.FSA_LIMIT_MFS_CENTS);
  });

  it('more FSA money than care: the rest is lost', () => {
    // 2026 joint, 100,000, 3,000 of care, 5,000 in the FSA: 5,000 x 19.65% = 982.50, less 2,000 forfeited.
    const r = run({ year: 2026, kids: 1, income: '100000', pay: '60000', other: '40000', care: '3000', fsa: '5000' });
    assert.equal(r.yours.forfeited, 200_000);
    near(r.yours.fsaSaving, -1_017.5, 'FSA only');
    near(r.yours.credit, 0, 'credit left');
  });
});

describe('rules and edges', () => {
  it('$0 in the FSA is the credit alone; no pay for one parent means neither', () => {
    for (const fsa of ['0', '']) assert.equal(run({ fsa }).yours.total, run({}).creditOnly.credit);
    const none = run({ other: '0' });
    assert.equal(none.kind, 'neither');
    assert.equal(none.creditOnly.credit, 0);
  });

  it('a typed tax rate replaces the estimate, and a plan limit is respected', () => {
    near(run({ rate: '22%' }).yours.incomeTaxSaved, 1_650, 'typed rate');
    const r = run({ planMax: '5000', income: '300000', pay: '200000', other: '100000' });
    assert.equal(r.typed, 500_000);
    assert.ok(r.best.fsa <= 500_000);
    assert.equal(run({ fsa: '99999' }).typed, R.FSA_LIMIT_CENTS);
  });

  it('empty and silly boxes get a plain message naming the box', () => {
    for (const field of ['income', 'care', 'pay', 'other']) {
      for (const bad of ['', '-5', 'abc', '1e9', '1.234', '99999999999']) {
        const r = run({ [field]: bad });
        assert.equal(r.field, field, `${field}=${bad}`);
        assert.match(r.error, /^(Type|Check) /);
      }
    }
    for (const rate of ['-1', '50', 'x', '22%%']) assert.equal(run({ rate }).field, 'rate');
    assert.equal(run({ fsa: '-1' }).field, 'fsa');
    assert.equal(run({ filing: 'hoh', pay: '', other: 'ignored' }).pay, 12_000_000, 'blank pay means all of the income');
    assert.equal(run({ income: '$120,000.00' }).income, 12_000_000);
    for (const o of [{ income: '0', pay: '0', other: '0' }, { care: '0' }, { pay: '1', other: '1' }]) {
      const r = run(o);
      assert.ok(Number.isFinite(r.best.total) && r.best.total >= 0);
      assert.doesNotMatch(Object.values(verdict(r)).join(' '), /NaN|Infinity|undefined|null/);
    }
  });

  it('credit rate: every line of the IRS 2026 table, on both sides of each step', () => {
    // [over, joint rate, other rate] as printed for line 8.
    const low = [15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43].map((k, n) => [k, 49 - n]);
    const steps = {
      mfj: [...low, ...Array.from({ length: 15 }, (_, n) => [150 + 4 * n, 34 - n])],
      single: [...low, ...Array.from({ length: 15 }, (_, n) => [75 + 2 * n, 34 - n])],
    };
    assert.deepEqual([steps.mfj.at(-1), steps.single.at(-1)], [[206, 20], [103, 20]]);
    for (const [filing, table] of Object.entries(steps)) {
      let before = 50;
      for (const [over, rate] of table) {
        assert.equal(creditRate(over * 1000, filing), before, `${filing} ${over},000`);
        assert.equal(creditRate(over * 1000 + 1, filing), rate, `${filing} ${over},001`);
        before = rate;
      }
    }
  });

  it('tax tables give the base amounts printed in the revenue procedures', () => {
    const printed = {
      2026: { mfj: [[100_800, 11_600], [211_400, 35_932], [403_550, 82_048], [512_450, 116_896], [768_700, 206_583.5]], hoh: [[67_450, 7_740], [105_700, 16_155], [201_750, 39_207], [256_200, 56_631], [640_600, 191_171]], single: [[50_400, 5_800], [105_700, 17_966], [201_775, 41_024], [256_225, 58_448], [640_600, 192_979.25]], mfs: [[384_350, 103_291.75]] },
      2027: { mfj: [[104_050, 11_974], [218_250, 37_098], [416_650, 84_714], [529_100, 120_698], [793_650, 213_290.5]], hoh: [[69_650, 7_993], [109_100, 16_672], [208_300, 40_480], [264_550, 58_480], [661_350, 197_360]], single: [[52_025, 5_987], [109_125, 18_549], [208_325, 42_357], [264_550, 60_349], [661_375, 199_237.75]], mfs: [[396_825, 106_645.25]] },
    };
    const deduction = { 2026: { mfj: 32_200, hoh: 24_150, single: 16_100, mfs: 16_100 }, 2027: { mfj: 33_200, hoh: 24_925, single: 16_600, mfs: 16_600 } };
    for (const y of [2026, 2027]) {
      assert.deepEqual(TAX_YEARS[y].deduction, deduction[y]);
      for (const [f, rows] of Object.entries(printed[y])) for (const [at, tax] of rows) near(incomeTax(y, f, (at + deduction[y][f]) * 100), tax, `${y} ${f} ${at}`);
    }
    assert.equal(topRate(2027, 'mfj', 137_250_00), 12);
    assert.equal(topRate(2027, 'mfj', 137_251_00), 22);
  });
});

/** Form 2441 (2026), line by line, in dollars. */
function form2441({ filing, kids, income, care, pay, other, fsa, tax }) {
  const l12 = fsa;
  const l14 = Math.max(0, l12 - care);
  const l15 = l12 - l14;
  const l17 = Math.min(l15, care);
  const l18 = pay - fsa;
  const l19 = other ?? l18;
  const l20 = Math.max(0, Math.min(l17, l18, l19));
  const l25 = Math.min(l20, filing === 'mfs' ? 3750 : 7500);
  const l26 = l15 - l25;
  const agi = Math.max(0, income - fsa + l26);
  const l27 = kids > 1 ? 6000 : 3000;
  const l31 = Math.max(0, Math.min(l27 - l25, care - l25));
  const l4 = pay - fsa + l26;
  const l6 = Math.min(l31, l4, other ?? l4);
  let l8 = 0.5;
  for (let at = 15_000; at < 45_000 && agi > at; at += 2000) l8 -= 0.01;
  const [from, step] = filing === 'mfj' ? [150_000, 4000] : [75_000, 2000];
  for (let n = 0; n < 15 && agi > from + n * step; n++) l8 -= 0.01;
  return { excluded: l25, taxed: l26, credit: filing === 'mfs' ? 0 : Math.min(l6 * l8, tax(agi)) };
}

it('agrees with a separate line-by-line Form 2441, and never misses a better split', () => {
  let n = 0;
  for (const year of [2026, 2027]) for (const filing of ['mfj', 'hoh', 'single', 'mfs']) for (const kids of [1, 2])
    for (const income of [18_000, 43_001, 76_500, 151_000, 260_000]) for (const care of [1_800, 5_000, 14_000])
      for (const share of [0.5, 0.97]) {
        const married = filing === 'mfj' || filing === 'mfs';
        const pay = married ? Math.round(income * share) : income;
        const other = married ? income - pay : null;
        const tax = (agi) => incomeTax(year, filing, agi * 100) / 100;
        const r = (fsa) => compare({ year, filing, kids, income: `${income}`, care: `${care}`, pay: `${pay}`, other: `${other}`, fsa: `${fsa}` });
        let top = 0;
        for (const fsa of [0, 700, 2_500, 3_750, 6_000, 7_500]) {
          const got = r(fsa);
          const used = got.typed / 100;
          const want = form2441({ filing, kids, income, care, pay, other, fsa: used, tax });
          const at = JSON.stringify({ year, filing, kids, income, care, pay, used });
          near(got.yours.credit, want.credit, `credit ${at}`);
          near(got.yours.excluded, want.excluded, `tax free ${at}`);
          near(got.yours.taxed, want.taxed, `taxed ${at}`);
          assert.ok(got.best.fsa <= got.most && got.best.fsa <= care * 100, at);
          top = Math.max(top, got.yours.total);
          assert.ok(got.best.total >= top - 100, `a better split was missed ${at}`);
          // The reason given for the credit winning compares two rates: it has to be true.
          if (got.kind === 'credit') assert.ok(got.creditOnly.creditPct > got.fsaPct, `reason ${at}`);
          n++;
        }
      }
  assert.ok(n > 2000);
});

describe('the page', () => {
  const body = html.slice(html.indexOf('<body'));
  const decode = (s) => s.replace(/&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  const strip = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const whole = (c) => `$${Math.round(c / 100).toLocaleString('en-US')}`;

  it('every data-calc figure is what the calculator says', () => {
    const ex = { ex1: run({}), ex2: run({ kids: 1, income: '180000', pay: '100000', other: '80000', care: '10000' }) };
    // The income range in the short answer, to the nearest $5,000, with two equal earners.
    const wins = (y, inc) => run({ year: y, income: `${inc}`, pay: `${inc / 2}`, other: `${inc / 2}`, care: '7500' }).kind === 'credit';
    const all = [...html.matchAll(/data-calc="([\w.]+)">([^<]+)</g)];
    assert.equal(all.length, 16);
    for (const [, key, shown] of all) {
      const [e, k] = key.split('.');
      if (key === 'creditFrom' || key === 'creditTo') {
        const at = Number(shown.replace(/\D/g, ''));
        const inside = key === 'creditFrom' ? 5_000 : -5_000;
        for (const y of [2026, 2027]) {
          assert.ok(wins(y, at + inside), `${key} ${y}: the credit should win at ${at + inside}`);
          assert.ok(!wins(y, at - inside), `${key} ${y}: it should not at ${at - inside}`);
        }
        continue;
      }
      const r = ex[e];
      const want = k === 'gap' ? whole(Math.abs(r.creditOnly.credit - r.yours.fsaSaving))
        : k === 'creditPct' ? `${r.creditOnly.creditPct}%`
          : whole(k === 'credit' ? r.creditOnly.credit : r.yours[k]);
      assert.equal(shown, want, key);
    }
  });

  it('one child with $7,500 of care: the FSA wins at every income, as the short answer says', () => {
    for (const year of [2026, 2027]) for (const filing of ['mfj', 'hoh']) for (let inc = 20_000; inc <= 500_000; inc += 5_000)
      assert.equal(run({ year, filing, kids: 1, care: '7500', income: `${inc}`, pay: `${filing === 'mfj' ? inc / 2 : inc}`, other: `${inc / 2}` }).kind, 'fsa', `${year} ${filing} ${inc}`);
  });

  it('the limits table is rules.ts', () => {
    const want = { limit: R.FSA_LIMIT_CENTS, limitMfs: R.FSA_LIMIT_MFS_CENTS, capOne: R.CREDIT_CAP_ONE_CENTS, capTwo: R.CREDIT_CAP_TWO_CENTS };
    const all = [...html.matchAll(/data-rule="(\d+)\.(\w+)">([^<]+)</g)];
    assert.equal(all.length, 8);
    for (const [, , k, shown] of all) assert.equal(shown, whole(want[k]), k);
  });

  it('leads with the disclaimer, and shows every source as its full .gov address', () => {
    const top = strip(body.slice(0, body.indexOf('<h1')));
    for (const t of ['not a government site', 'not affiliated with, endorsed by or acting for the IRS', 'not tax advice']) assert.ok(top.includes(t), t);
    const section = html.slice(html.indexOf('<section id="sources">'));
    const links = [...section.slice(0, section.indexOf('</section>')).matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
    assert.equal(links.length, 11);
    for (const [, url, shown] of links) {
      assert.equal(shown, url);
      assert.match(url, /^https:\/\/www\.(irs|govinfo|ecfr)\.gov\//);
    }
    for (const k of ['pub15b', 'irsCreditChanges', 'law', 'pub503', 'form2441', 'cafeteriaRegs']) assert.ok(links.some(([, u]) => u === R.SOURCE_URLS[k]), k);
  });

  it('the FAQ markup matches the visible questions', () => {
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const faq = html.slice(html.indexOf('<section id="faq">'), html.indexOf('<section id="sources">'));
    const shown = [...faq.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [strip(m[1]), strip(m[2])]);
    assert.deepEqual(ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), shown);
    assert.equal(shown.length, 6);
  });

  it('sends and stores nothing, labels every box, has one Play button, and is linked and in the sitemap', () => {
    for (const f of [html, js, ...FILES.map((f) => read(`assets/daycare-dollars/domain/${f}.js`))])
      assert.doesNotMatch(f, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|document\.cookie|<form[^>]* action=/);
    const ids = [...body.matchAll(/<(?:input|select) id="([\w-]+)"/g)].map((m) => m[1]);
    assert.equal(ids.length, 10);
    for (const id of ids) assert.ok(body.includes(`for="${id}"`), id);
    assert.equal(body.match(/play\.google\.com/g).length, 1);
    assert.ok(read('daycare-dollars/index.html').includes('href="/daycare-dollars/fsa-vs-child-care-credit/"'));
    assert.ok(read('sitemap.xml').includes('https://lonexa.ai/daycare-dollars/fsa-vs-child-care-credit/'));
  });
});

describe('the app\'s code', () => {
  const dir = fileURLToPath(new URL('../lonexa-daycare-dollars', ROOT));
  for (const f of FILES) {
    it(`${f}: the browser file is made from the copy, and the copy is the app's`, (t) => {
      assert.equal(read(`assets/daycare-dollars/domain/${f}.js`), browserFile(f), 'run node scripts/daycare-dollars-fsa-vs-credit.mjs');
      let theirs = null;
      if (existsSync(dir)) {
        try {
          theirs = execFileSync('git', ['-C', dir, 'show', `origin/main:src/domain/${f}.ts`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        } catch { theirs = null; }
      }
      if (theirs === null) return t.skip('lonexa-daycare-dollars not next to this repo');
      assert.equal(read(`scripts/daycare-dollars/${f}.ts`), theirs, `copy src/domain/${f}.ts over and run node scripts/daycare-dollars-fsa-vs-credit.mjs`);
    });
  }
});

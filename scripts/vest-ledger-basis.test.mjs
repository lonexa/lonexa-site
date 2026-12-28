/**
 * /vest-ledger/espp-rsu-cost-basis-calculator/: the calculator runs the app's
 * code, the app's own test cases pass on the files the browser loads, and every
 * amount on the page is what that code returns.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { EXAMPLES, correctBasis, form8949 } from '../assets/vest-ledger/basis.js';
import { FILES, browserFile } from './vest-ledger-basis.mjs';

const ROOT = new URL('../', import.meta.url);
const DIR = 'vest-ledger/espp-rsu-cost-basis-calculator/';
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read(`${DIR}index.html`);
const script = read('assets/vest-ledger/basis.js');
const APP = fileURLToPath(new URL('../lonexa-vest-ledger/', ROOT));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (c) => `${c < 0 ? '-' : ''}$${(Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

describe('the calculation is the app’s', () => {
  for (const f of [...FILES, 'engine.test']) {
    it(`${f}.ts is the app’s file byte for byte`, { skip: !existsSync(`${APP}src/domain/engine.ts`) && 'app repo not checked out' }, () => {
      assert.equal(read(`scripts/vest-ledger/${f}.ts`), execFileSync('git', ['show', `origin/main:src/domain/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
    });
  }
  for (const f of FILES) it(`the browser's ${f}.js is current`, () => assert.equal(read(`assets/vest-ledger/domain/${f}.js`), browserFile(f)));

  it('the app’s own test cases pass on the browser’s files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vest-ledger-'));
    try {
      const js = stripTypeScriptTypes(read('scripts/vest-ledger/engine.test.ts'))
        .replace(/from '\.\/(\w+)\.ts'/g, (_, f) => `from '${new URL(`assets/vest-ledger/domain/${f}.js`, ROOT)}'`);
      writeFileSync(join(dir, 'app.test.mjs'), js);
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(dir, 'app.test.mjs')], { encoding: 'utf8', env });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(Number(r.stdout.match(/^# pass (\d+)$/m)?.[1]) >= 25, 'the app’s cases did not run');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

/** Typed fields in, what the app's engine.test.ts expects out (in cents). */
const brief = { kind: 'espp', offeringDate: '2025-11-30', offeringFmv: '100', purchaseDate: '2026-05-31', purchaseFmv: '118.40', paid: '85', discount: '15', shares: '42', saleDate: '2026-12-17', salePrice: '120' };
const old = { ...brief, offeringDate: '2023-01-01', purchaseDate: '2023-06-30', shares: '10', saleDate: '2026-01-02' };
const rsu = { kind: 'rsu', vestDate: '2026-05-31', vestFmv: '152.37', shares: '27', saleDate: '2026-12-01', salePrice: '160' };
const CASES = [
  ['disqualifying sale', brief, { kind: 'disqualifying', term: 'short', ordinaryCents: 140280, correctBasisCents: 497280, brokerBasisCents: 357000, adjustmentCents: -140280, gainCents: 6720 }],
  ['disqualifying sale below the purchase value: a loss, and the discount is still pay', { ...brief, saleDate: '2026-08-01', salePrice: '100' }, { kind: 'disqualifying', ordinaryCents: 140280, gainCents: -77280 }],
  ['qualifying sale, large gain: pay is the discount at the offering date', { ...old, salePrice: '200' }, { kind: 'qualifying', term: 'long', ordinaryCents: 15000, correctBasisCents: 100000, adjustmentCents: -15000, gainCents: 100000 }],
  ['qualifying sale, small gain: pay stops at the gain', { ...old, salePrice: '90' }, { kind: 'qualifying', ordinaryCents: 5000, correctBasisCents: 90000, gainCents: 0 }],
  ['qualifying sale at a loss: nothing is pay and nothing to adjust', { ...old, salePrice: '70' }, { kind: 'qualifying', ordinaryCents: 0, correctBasisCents: 85000, adjustmentCents: 0, gainCents: -15000 }],
  ['a smaller plan discount', { ...old, salePrice: '200', discount: '10' }, { ordinaryCents: 10000 }],
  ['RSU, box 1e left empty: the basis and gain, and no adjustment', rsu, { kind: 'rsu', ordinaryCents: 0, correctBasisCents: 411399, brokerBasisCents: null, adjustmentCents: null, gainCents: 20601 }],
  ['RSU, broker typed as zero', { ...rsu, brokerBasis: '0' }, { brokerBasisCents: 0, adjustmentCents: -411399, correctBasisCents: 411399, gainCents: 20601 }],
  ['RSU, broker already right', { ...rsu, brokerBasis: '4,113.99' }, { adjustmentCents: 0, gainCents: 20601 }],
  ['RSU sold at a loss', { ...rsu, salePrice: '150' }, { gainCents: 405000 - 411399 }],
  ['fees come off the proceeds, not the basis', { ...brief, fees: '4.95' }, { proceedsCents: 503505, correctBasisCents: 497280 }],
];

describe('typed numbers give the app’s answers', () => {
  for (const [name, fields, want] of CASES) {
    it(name, () => {
      const { result } = correctBasis(fields);
      for (const [k, v] of Object.entries(want)) assert.equal(result[k], v, k);
      if (result.brokerBasisCents === null) assert.equal(form8949(result), null);
      else assert.equal(result.proceedsCents - result.brokerBasisCents + result.adjustmentCents, result.gainCents, 'column (h) is the gain');
    });
  }

  it('Publication 525 examples 10 and 11: $200 and $300 of wages', () => {
    // $22 at the offering, $20 option price: a discount of 2/22. The box takes two
    // decimals, so the $200 can be a few cents off; the app's own case is exact.
    const willow = { ...brief, offeringDate: '2023-01-10', offeringFmv: '22', purchaseDate: '2024-07-10', purchaseFmv: '23', paid: '20', discount: '9.09', shares: '100', salePrice: '30' };
    const late = correctBasis({ ...willow, saleDate: '2025-09-10' }).result;
    assert.equal(late.kind, 'qualifying');
    assert.ok(Math.abs(late.ordinaryCents - 20000) <= 5 && Math.abs(late.gainCents - 80000) <= 5);
    const early = correctBasis({ ...willow, saleDate: '2025-01-10' }).result;
    assert.deepEqual([early.kind, early.ordinaryCents, early.gainCents], ['disqualifying', 30000, 70000]);
  });

  it('the holding period: the anniversary itself is too early, the next day counts', () => {
    const kind = (f) => correctBasis({ ...brief, ...f }).result.kind;
    const twoYears = { offeringDate: '2025-01-15', purchaseDate: '2025-07-15' };
    assert.equal(kind({ ...twoYears, saleDate: '2027-01-15' }), 'disqualifying');
    assert.equal(kind({ ...twoYears, saleDate: '2027-01-16' }), 'qualifying');
    const oneYear = { offeringDate: '2024-01-01', purchaseDate: '2025-06-30' };
    assert.equal(kind({ ...oneYear, saleDate: '2026-06-30' }), 'disqualifying');
    assert.equal(kind({ ...oneYear, saleDate: '2026-07-01' }), 'qualifying');
    const leap = { offeringDate: '2024-02-29', purchaseDate: '2024-08-31' };
    assert.equal(kind({ ...leap, saleDate: '2026-03-01' }), 'disqualifying');
    assert.equal(kind({ ...leap, saleDate: '2026-03-02' }), 'qualifying');
    const term = (saleDate) => correctBasis({ ...rsu, vestDate: '2026-03-15', saleDate }).result.term;
    assert.equal(term('2027-03-15'), 'short');
    assert.equal(term('2027-03-16'), 'long');
  });

  it('empty boxes are named, never counted as zero', () => {
    assert.equal(correctBasis({ kind: 'espp' }).missing.length, 9);
    assert.equal(correctBasis({ kind: 'rsu' }).missing.length, 5);
    for (const k of Object.keys(brief)) if (k !== 'kind') assert.equal(correctBasis({ ...brief, [k]: ' ' }).missing?.length, 1, k);
    assert.ok(correctBasis(brief).brokerAssumed);
    assert.ok(!correctBasis({ ...brief, brokerBasis: '0' }).brokerAssumed);
    const waits = (f) => { const r = correctBasis({ ...rsu, ...f }); return [r.needsBox1e, r.brokerAssumed]; };
    assert.deepEqual([waits({}), waits({ brokerBasis: ' ' }), waits({ brokerBasis: '0' })], [[true, false], [true, false], [false, false]]);
    assert.ok(!correctBasis(brief).needsBox1e);
  });

  it('zeros and bad input are refused where the app refuses them', () => {
    for (const bad of [{ shares: '0' }, { salePrice: '0' }, { offeringFmv: '0' }, { purchaseFmv: '0' }, { shares: '-4' }, { paid: 'ten' }, { paid: '1.23456' }, { discount: '16' }, { fees: '1.234' }, { brokerBasis: 'x' }, { saleDate: '2026-02-30' }, { saleDate: '2026-05-30' }, { purchaseDate: '2025-11-29' }]) {
      const r = correctBasis({ ...brief, ...bad });
      assert.ok(r.errors?.length === 1 && !r.result, JSON.stringify(bad));
    }
    assert.ok(correctBasis({ ...rsu, vestFmv: '0' }).errors);
    assert.equal(correctBasis({ ...brief, fees: '0', discount: '0' }).result.ordinaryCents, 140280);
  });
});

describe('the page', () => {
  const LOTS = { early: EXAMPLES.espp, late: { ...EXAMPLES.espp, saleDate: '2027-12-02' }, rsu: EXAMPLES.rsu, rsuFull: EXAMPLES.rsuFull };
  const marks = [...page.matchAll(/data-calc="(\w+)\.(\w+)">([^<]*)</g)];
  it('marks every example amount', () => assert.equal(marks.length, 26));
  for (const [, lot, key, shown] of marks) {
    it(`${lot}.${key} = ${shown}`, () => {
      const { result } = correctBasis(LOTS[lot]);
      assert.equal(shown, key.length === 1 ? form8949(result)[key] : usd(result[key]));
    });
  }
  it('the late example is sold on its first qualifying day', () => {
    assert.equal(correctBasis(LOTS.late).qualifiesOn, LOTS.late.saleDate);
    assert.equal(correctBasis(LOTS.late).result.kind, 'qualifying');
    assert.equal(correctBasis(LOTS.early).result.kind, 'disqualifying');
  });

  it('opens with the app’s disclaimer, the one on /vest-ledger/', () => {
    const disclaimer = (html) => text(html.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)[0]).match(/^Disclaimer: .*?has the final word\./)[0];
    assert.equal(disclaimer(page), disclaimer(read('vest-ledger/index.html')));
    assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
    assert.ok(text(page).includes('its figures are estimates'));
  });
  it('shows every IRS link as a full address, and lists it under Sources', () => {
    const sources = page.slice(page.indexOf('<section id="sources">'));
    const links = [...page.matchAll(/<a href="(https:\/\/www\.irs\.gov\/[^"]+)">([^<]*)<\/a>/g)];
    assert.ok(links.length >= 11);
    for (const [, href, shown] of links) {
      assert.equal(shown, href);
      assert.ok(sources.includes(`<a href="${href}">`), href);
    }
  });
  it('the price and what Pro adds match the store listing', { skip: !existsSync(`${APP}store/listing.md`) && 'app repo not checked out' }, () => {
    const listing = execFileSync('git', ['show', 'origin/main:store/listing.md'], { cwd: APP, encoding: 'utf8' });
    for (const s of ['PRO, ONE PAYMENT OF $9.99', 'Not a subscription', 'FREE, FOR ONE PLAN', 'More than one plan or employer', 'The Year view', 'A tax-season PDF', 'CSV files', 'A backup file', 'No account', 'No ads']) assert.ok(listing.includes(s), s);
    for (const [, p] of page.matchAll(/US\$(\d+\.\d\d)/g)) assert.equal(p, '9.99');
  });
  it('sends and stores nothing', () => {
    for (const js of [script, ...FILES.map((f) => read(`assets/vest-ledger/domain/${f}.js`))]) assert.doesNotMatch(js, /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|cookie|location/);
    assert.doesNotMatch(page, /<form[^>]*\b(action|method)=/);
  });
  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
  it('is in the sitemap and linked from /vest-ledger/', () => {
    assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
    assert.ok(read('vest-ledger/index.html').includes(`href="/${DIR}"`));
  });
});

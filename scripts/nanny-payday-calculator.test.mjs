/**
 * /nanny-payday/nanny-tax-calculator/ and /nanny-payday/: the calculator runs
 * the app's code, agrees with the app's tax engine to the cent, and every figure
 * and date on both pages is one the app applies.
 *
 *   node --test scripts/nanny-payday-calculator.test.mjs
 *
 * (work-months-sources.test.mjs checks that scripts/nanny-payday/*.ts are the
 * app's files, byte for byte.)
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { nannyTax } from '../assets/nanny-payday/calculator.js';
import { FILES, browserFile } from './nanny-payday-calculator.mjs';
import { estimate } from './nanny-payday/estimate.ts';
import { money, moneyShort, parseHours, parseMoney } from './nanny-payday/numbers.ts';
import { DISCLAIMER, FUTA_QUARTER_TEST, FUTA_WAGE_CAP, SOURCE_LIST, TAX_YEARS } from './nanny-payday/rules.ts';
import { householdYear, setAside, withhold } from './nanny-payday/tax.ts';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const calc = read('nanny-payday/nanny-tax-calculator/index.html');
const product = read('nanny-payday/index.html');
const text = (h) => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Typed boxes, and the answer worked out separately in exact fractions. Cents. */
const CASES = [
  ['2026: one cent under the $3,000 limit', { year: 2026, rate: '2999.99', hours: '1', weeks: 1, familyPays: false }, { wages: 299999, met: false, share: 0, futa: 1800, cost: 301799, setAside: 1800 }],
  ['2026: exactly $3,000', { year: 2026, rate: '15', hours: '40', weeks: 5, familyPays: false }, { wages: 300000, met: true, share: 22950, futa: 1800, cost: 324750, setAside: 9540 }],
  ['2027: $3,000 is under the 2027 limit', { year: 2027, rate: '15', hours: '40', weeks: 5, familyPays: false }, { wages: 300000, met: false, share: 0, futa: 1800, cost: 301800, setAside: 360 }],
  ['2027: one cent under the $3,100 limit', { year: 2027, rate: '3099.99', hours: '1', weeks: 1, familyPays: false }, { wages: 309999, met: false, share: 0, futa: 1860, cost: 311859, setAside: 1860 }],
  ['2027: exactly $3,100', { year: 2027, rate: '77.50', hours: '40', weeks: 1, familyPays: false }, { wages: 310000, met: true, share: 23715, futa: 1860, cost: 335575, setAside: 49290 }],
  ['2027: exactly $3,100, their share paid by the family', { year: 2027, rate: '77.50', hours: '40', weeks: 1, familyPays: true }, { wages: 310000, met: true, share: 23715, futa: 1860, cost: 359290, setAside: 49290 }],
  ['2026: a quarter one cent under $1,000', { year: 2026, rate: '999.99', hours: '1', weeks: 1, familyPays: false }, { wages: 99999, met: false, share: 0, futa: 0, cost: 99999, setAside: 0 }],
  ['2026: a quarter of exactly $1,000', { year: 2026, rate: '25', hours: '40', weeks: 1, familyPays: false }, { wages: 100000, met: false, share: 0, futa: 600, cost: 100600, setAside: 600 }],
  ['2027: thirteen weeks just under $1,000, above it for the year', { year: 2027, rate: '19.23', hours: '4', weeks: 52, familyPays: false }, { wages: 399984, met: true, share: 30599, futa: 0, cost: 430583, setAside: 1177 }],
  ['2027: thirteen weeks just over $1,000', { year: 2027, rate: '19.24', hours: '4', weeks: 52, familyPays: false }, { wages: 400192, met: true, share: 30615, futa: 2401, cost: 433208, setAside: 1224 }],
  ['2027: wages of exactly $7,000', { year: 2027, rate: '17.50', hours: '40', weeks: 10, familyPays: false }, { wages: 700000, met: true, share: 53550, futa: 4200, cost: 757750, setAside: 11130 }],
  ['2027: exactly 40 hours, no overtime', { year: 2027, rate: '20', hours: '40', weeks: 50, familyPays: false }, { wages: 4000000, met: true, share: 306000, futa: 4200, cost: 4310200, setAside: 12324 }],
  ['2027: 45 hours, the worked example', { year: 2027, rate: '24', hours: '45', weeks: 50, familyPays: false }, { wages: 5700000, met: true, share: 436050, futa: 4200, cost: 6140250, setAside: 17526 }],
  ['2027: 45 hours, their share paid by the family', { year: 2027, rate: '24', hours: '45', weeks: 50, familyPays: true }, { wages: 5700000, met: true, share: 436050, futa: 4200, cost: 6576300, setAside: 17526 }],
  ['2026: 52.5 hours, odd cents', { year: 2026, rate: '23.75', hours: '52.5', weeks: 47, familyPays: false }, { wages: 6557957, met: true, share: 501683, futa: 4200, cost: 7063840, setAside: 21438 }],
  ['2027: hours typed as 42:20', { year: 2027, rate: '21.35', hours: '42:20', weeks: 49, familyPays: true }, { wages: 4550777, met: true, share: 348134, futa: 4200, cost: 5251245, setAside: 14296 }],
  ['2026: exactly the $184,500 wage base', { year: 2026, rate: '92.25', hours: '40', weeks: 50, familyPays: false }, { wages: 18450000, met: true, share: 1411425, futa: 4200, cost: 19865625, setAside: 56541 }],
  ['2026: over the wage base', { year: 2026, rate: '100', hours: '40', weeks: 50, familyPays: false }, { wages: 20000000, met: true, share: 1433900, futa: 4200, cost: 21438100, setAside: 57440 }],
  ['2027: over the wage base', { year: 2027, rate: '100', hours: '40', weeks: 50, familyPays: true }, { wages: 20000000, met: true, share: 1482260, futa: 4200, cost: 22968720, setAside: 59375 }],
];

/** The same year in the app's bookkeeping engine: wages by quarter, thirteen weeks to a quarter. */
function engineYear({ year, rate, hours, weeks, familyPays }) {
  const { weekGross } = estimate({ year, by: 'rate', amount: parseMoney(rate), minutes: parseHours(hours), weeks, overtime: 'over40', familyPays });
  const [q1, q2, q3, q4] = [0, 1, 2, 3].map((q) => weekGross * Math.max(0, Math.min(13, weeks - 13 * q)));
  return householdYear({
    people: [{ id: 'a', name: 'A', expects: false }],
    checks: [],
    earlier: [{ id: 'e', personId: 'a', year, q1, q2, q3, q4, premium: 0, ss: 0, medicare: 0, fed: 0, state: 0, familyPays, coverage: 'all' }],
    fullCredit: true,
    priorFutaYear: null,
  }, year);
}

describe('nanny tax calculator: the numbers', () => {
  for (const f of FILES) it(`the browser's ${f}.js is current`, () => assert.equal(read(`assets/nanny-payday/domain/${f}.js`), browserFile(f)));

  for (const [name, input, want] of CASES) {
    it(name, () => {
      const r = nannyTax(input);
      assert.deepEqual({ wages: r.wages, met: r.met, share: r.employerShare, futa: r.futa, cost: r.yearCost, setAside: r.setAside }, want, 'worked out separately');
      assert.equal(r.nannyShare, r.employerShare);

      const y = engineYear(input);
      assert.equal(r.wages, y.wages, 'wages');
      assert.equal(r.met, y.people[0].crossed, 'limit');
      assert.equal(r.employerShare, y.employerFica, 'employer share');
      assert.equal(r.nannyShare, y.employeeFica, 'nanny share');
      assert.equal(r.futa, y.futa, 'FUTA');
      assert.equal(r.irs, y.irs, 'to the IRS');
      assert.equal(r.yearCost, y.wages + y.employerFica + y.futa + (input.familyPays ? y.employeeFica : 0), 'yearly cost');
      assert.ok(r.setAside * input.weeks >= r.irs && (r.setAside - 1) * input.weeks < r.irs, 'weekly amount');
    });
  }

  it('says what is wrong with a box it cannot use', () => {
    const ok = { year: 2027, rate: '24', hours: '45', weeks: '50', familyPays: false };
    assert.ok(!nannyTax(ok).error);
    for (const bad of [{ year: 2028 }, { rate: '' }, { rate: 'abc' }, { rate: '0' }, { rate: '-5' }, { hours: '' }, { hours: '169' }, { hours: '0' }, { weeks: '' }, { weeks: '0' }, { weeks: '53' }, { weeks: '2.5' }]) {
      assert.ok(nannyTax({ ...ok, ...bad }).error, JSON.stringify(bad));
    }
  });
});

describe('nanny tax calculator: the page', () => {
  const body = calc.slice(calc.indexOf('<body'));

  it('leads with the disclaimer and links every official source there and in the list', () => {
    const top = body.slice(0, body.indexOf('<h1'));
    assert.match(text(top), /This is not a government site\. .*not affiliated with, endorsed by or acting for .*not tax or legal advice\./);
    const links = (h) => [...new Set([...h.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]))];
    const section = body.slice(body.indexOf('<section id="sources">')).split('</section>')[0];
    const all = links(section);
    assert.deepEqual(links(top).sort(), [...all].sort());
    for (const u of all) {
      assert.match(u, /^https:\/\/www\.(irs|ssa|dol)\.gov\//);
      assert.ok(section.includes(`<a href="${u}">${u}</a>`), `${u} is not shown in full`);
    }
    for (const s of SOURCE_LIST) assert.ok(all.includes(s.url), s.url);
  });

  it('every limit and date in the table is the app’s', () => {
    const day = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${iso}T00:00:00Z`));
    const marks = [...calc.matchAll(/data-rule="([^"]+)">([^<]+)</g)];
    assert.equal(marks.length, 12);
    for (const [, key, shown] of marks) {
      const [year, field] = key.split('.');
      const v = key === 'futaQuarter' ? FUTA_QUARTER_TEST : key === 'futaCap' ? FUTA_WAGE_CAP : TAX_YEARS[year][field];
      assert.equal(shown, typeof v === 'number' ? moneyShort(v) : day(v), key);
    }
    const long = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${iso}T00:00:00Z`));
    const faq = text(body.split('<section id="faq">')[1].split('</section>')[0]);
    for (const y of Object.values(TAX_YEARS)) {
      for (const s of [moneyShort(y.ficaThreshold), long(y.w2Due), long(y.scheduleHDue)]) assert.ok(faq.includes(s), s);
    }
  });

  it('the worked example is what the calculator answers for the values it opens with', () => {
    const field = (id) => calc.match(new RegExp(`id="${id}"[^>]*value="([^"]*)"`))[1];
    const input = { year: 2027, rate: field('n-rate'), hours: field('n-hours'), weeks: field('n-weeks'), familyPays: false };
    assert.ok(calc.includes('<option value="2027" selected>'));
    assert.ok(text(body).includes(`$${input.rate} an hour, ${input.hours} hours a week, ${input.weeks} weeks in 2027`));
    const r = nannyTax(input);
    const marks = [...calc.matchAll(/data-calc="(\w+)">([^<]+)</g)];
    assert.equal(marks.length, 7);
    for (const [, key, shown] of marks) assert.equal(shown, money(r[key]), key);
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(calc.slice(calc.indexOf('<form'), calc.indexOf('</form>')), /\baction=|type="submit"/);
    assert.doesNotMatch(calc + read('assets/nanny-payday/calculator.js'), /fetch\(|localStorage|sendBeacon|XMLHttpRequest/);
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(calc.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...calc.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.ok(shown.length >= 5);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
});

describe('/nanny-payday/', () => {
  const body = product.slice(product.indexOf('<body'));

  it('leads with the app’s disclaimer and lists its sources as full URLs', () => {
    assert.ok(text(body.slice(0, body.indexOf('<h1'))).includes(`Disclaimer: ${DISCLAIMER}`));
    for (const { url } of SOURCE_LIST) assert.ok(body.includes(`<a href="${url}">${url}</a>`), url);
  });

  it('the example check is what the app works out', () => {
    const check = { id: 'c', personId: 'a', paidOn: '2027-01-08', createdAt: '1', gross: 114_000, premium: 0, fed: 0, state: 0, familyPays: false, coverage: 'all' };
    const book = { people: [{ id: 'a', name: 'A', expects: true }], checks: [], earlier: [], fullCredit: true, priorFutaYear: null };
    const w = withhold(book, { ...check, catchUp: true });
    const s = setAside({ ...book, checks: [{ ...check, ss: w.ss, medicare: w.medicare }] }, 'c');
    const want = { gross: check.gross, taken: w.ss + w.medicare, net: w.net, employer: s.employer, futa: s.futa, irs: s.irs };
    const marks = [...product.matchAll(/data-calc="(\w+)">([^<]+)</g)];
    assert.equal(marks.length, 6);
    for (const [, key, shown] of marks) assert.equal(shown, money(want[key]), key);
  });

  it('Pro is one payment at one price', () => {
    assert.ok(product.includes('"price": "14.99"'));
    const prices = [...product.matchAll(/US\$(\d+\.\d\d)/g)].map((m) => m[1]);
    assert.ok(prices.length >= 3);
    for (const p of prices) assert.equal(p, '14.99');
    assert.ok(text(body).includes('not a subscription'));
  });

  it('the questions shown are the ones in the structured data', () => {
    const faq = [...product.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'FAQPage');
    const shown = [...product.slice(product.indexOf('id="faq"')).matchAll(/<h3>([\s\S]*?)<\/h3><\/div>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
    assert.deepEqual(shown, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });

  let listing = null;
  try {
    listing = execFileSync('git', ['-C', fileURLToPath(new URL('../lonexa-nanny-payday', ROOT)), 'show', 'origin/main:store/listing.md'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { /* the app's repository is not next to this one */ }
  it('agrees with the app’s store listing', { skip: listing === null && 'app repo not checked out' }, () => {
    const full = listing.split('## Full description')[1].split('\n## ')[0];
    assert.ok(full.includes(`DISCLAIMER: ${DISCLAIMER}`));
    assert.ok(full.includes('PRO, $14.99 ONCE'));
    for (const [url] of full.matchAll(/https:\/\/\S+/g)) assert.ok(product.includes(`href="${url}"`), url);
  });
});

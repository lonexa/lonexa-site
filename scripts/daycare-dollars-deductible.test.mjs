/** /daycare-dollars/is-daycare-tax-deductible/: every checker answer and result, the table against the checker, the figures, the sources and the questions. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { ANSWERS, HEADLINES, QUESTIONS, check } from '../assets/daycare-dollars/deductible-check.js';
import * as R from './daycare-dollars/rules.ts';

const DIR = 'daycare-dollars/is-daycare-tax-deductible/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const js = read('assets/daycare-dollars/deductible-check.js');
const body = page.slice(page.indexOf('<body'));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;

const GOOD = { age: 'under13', kind: 'daycare', work: 'yes', fsa: 'no', id: 'yes' };
const PAGES = {
  pub503: 'https://www.irs.gov/publications/p503',
  form2441: 'https://www.irs.gov/instructions/i2441',
  credit: 'https://www.irs.gov/credits-deductions/individuals/child-and-dependent-care-credit-information',
  topic602: 'https://www.irs.gov/taxtopics/tc602',
  w10: 'https://www.irs.gov/forms-pubs/about-form-w-10',
  pub15b: 'https://www.irs.gov/publications/p15b',
  law: 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm',
  draft503: 'https://www.irs.gov/pub/irs-dft/p503--dft.pdf',
};

/** Written out by hand from Publication 503, so a slip in the checker's own table fails here. */
const EXPECTED = {
  age: { under13: 'yes', turned13: ['check', /day before the 13th birthday/], over13: ['no', /under 13/], needscare: ['check', /can’t care for themselves.*8 hours a day/] },
  kind: {
    daycare: 'yes', preschool: 'yes', afterschool: 'yes', daycamp: 'yes', sitter: 'yes', relative: 'yes',
    kindergarten: ['no', /education, not care/], overnight: ['no', /overnight camp/], summerschool: ['no', /tutoring are for education/], closefamily: ['no', /spouse.*other parent.*dependent.*under 19/],
  },
  work: { yes: 'yes', looking: ['check', /earned income/], some: ['check', /only the days you worked/], student: ['check', /only one of you in any month/], no: ['no', /work or look for work/] },
  fsa: { no: 'yes', some: ['check', /\$3,000 for one child or \$6,000 for two or more/], all: ['no', /can’t use the same care/], unsure: ['check', /box 10/] },
  id: { yes: 'yes', exempt: 'yes', no: ['check', /name, address and tax ID/], refused: ['check', /See Attached Statement/] },
};

for (const q of QUESTIONS) {
  it(`checker: every "${q}" answer gives the expected result and reason`, () => {
    assert.deepEqual(Object.keys(ANSWERS[q]).sort(), Object.keys(EXPECTED[q]).sort());
    for (const [answer, want] of Object.entries(EXPECTED[q])) {
      const r = check({ ...GOOD, [q]: answer });
      const [result, why] = want === 'yes' ? ['yes', /\w/] : want;
      assert.equal(r.result, result, answer);
      assert.equal(r.reasons.length, 1, answer);
      assert.match(r.reasons[0], why, answer);
    }
  });
}

it('checker: each care that counts has its own reason', () => {
  const kinds = Object.entries(EXPECTED.kind).filter(([, w]) => w === 'yes').map(([k]) => k);
  assert.equal(new Set(kinds.map((kind) => check({ ...GOOD, kind }).reasons[0])).size, kinds.length);
});

it('checker: across every combination, a "no" beats a "check", a "check" beats a "yes", and all reasons show', () => {
  const of = (q, a) => (EXPECTED[q][a] === 'yes' ? 'yes' : EXPECTED[q][a][0]);
  let combos = [{}];
  for (const q of QUESTIONS) combos = combos.flatMap((c) => Object.keys(EXPECTED[q]).map((a) => ({ ...c, [q]: a })));
  assert.equal(combos.length, 4 * 10 * 5 * 4 * 4);
  const seen = new Set();
  for (const c of combos) {
    const each = QUESTIONS.map((q) => of(q, c[q]));
    const want = each.includes('no') ? 'no' : each.includes('check') ? 'check' : 'yes';
    const r = check(c);
    assert.equal(r.result, want, JSON.stringify(c));
    assert.equal(r.reasons.length, want === 'yes' ? 1 : each.filter((e) => e === want).length);
    assert.ok(r.reasons.every((s) => typeof s === 'string' && s.length > 20));
    seen.add(r.result);
  }
  assert.deepEqual([...seen].sort(), Object.keys(HEADLINES).sort());
});

it('checker: gives nothing until all five are answered', () => {
  for (const q of QUESTIONS) {
    assert.equal(check({ ...GOOD, [q]: '' }), null);
    assert.equal(check({ ...GOOD, [q]: undefined }), null);
    assert.equal(check({ ...GOOD, [q]: 'toString' }), null);
  }
});

it('the form offers exactly the checker’s answers, and sends and stores nothing', () => {
  const form = page.slice(page.indexOf('<form'), page.indexOf('</form>'));
  assert.deepEqual([...form.matchAll(/<select id="d-(\w+)"/g)].map((m) => m[1]), QUESTIONS);
  for (const q of QUESTIONS) {
    const select = form.split(`<select id="d-${q}">`)[1].split('</select>')[0];
    assert.deepEqual([...select.matchAll(/value="(\w+)"/g)].map((m) => m[1]).sort(), Object.keys(ANSWERS[q]).sort(), q);
    assert.ok(form.includes(`<label for="d-${q}">`), q);
  }
  assert.doesNotMatch(form, /\baction=|\bmethod=|\bname=|type="submit"/);
  assert.doesNotMatch(js, /fetch|XMLHttp|sendBeacon|localStorage|sessionStorage|cookie|indexedDB|location|https?:/);
});

it('the table has all nine kinds of care, agrees with the checker and sources every row', () => {
  const rows = [...page.matchAll(/<tr data-kind="(\w+)"><td>(.*?)<\/td><td><strong>(.*?)<\/strong><\/td><td>(.*?)<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ['daycare', 'preschool', 'kindergarten', 'afterschool', 'daycamp', 'overnight', 'summerschool', 'sitter', 'relative']);
  for (const [, kind, , verdict, why] of rows) {
    const want = kind === 'relative' ? 'Depends' : check({ ...GOOD, kind }).result === 'yes' ? 'Usually counts' : 'Doesn’t count';
    assert.equal(text(verdict), want, kind);
    assert.match(why, /<a href="https:\/\/www\.irs\.gov\/publications\/p503">Publication 503, &ldquo;/, kind);
  }
});

it('opens with the disclaimer, then a two-sentence answer', () => {
  const top = text(body.slice(0, body.indexOf('<h1')));
  assert.match(top, /Disclaimer: This is general information, not tax advice\..*not affiliated with.*the IRS/);
  const lede = text(page.match(/<p class="lede">(.*?)<\/p>/s)[1]);
  assert.equal(lede.match(/\.(\s|$)/g).length, 2);
  assert.match(lede, /not as a deduction.*tax credit.*your spouse.*work or look for work/);
});

it('lists every source as a written-out URL, uses no other official link, and names the edition', () => {
  const sources = page.split('<section id="sources">')[1].split('</section>')[0];
  const listed = [...sources.matchAll(/<a href="([^"]+)">([^<]*)<\/a>/g)];
  assert.deepEqual(listed.map((m) => m[1]).sort(), Object.values(PAGES).sort());
  for (const [, href, shown] of listed) assert.equal(shown, href);
  for (const [, href] of page.matchAll(/href="(https:\/\/[^"]*\.gov[^"]*)"/g)) assert.ok(Object.values(PAGES).includes(href), href);
  for (const key of ['pub503', 'form2441', 'pub15b', 'law']) assert.equal(PAGES[key], R.SOURCE_URLS[key], key);
  assert.match(text(sources), /We used the 2025 edition of Publication 503.*final 2026 edition isn’t out yet/);
});

it('states only figures from the app’s rules, or the Pro price', () => {
  const known = [R.CREDIT_CAP_ONE_CENTS, R.CREDIT_CAP_TWO_CENTS, R.FSA_LIMIT_CENTS, R.FSA_LIMIT_MFS_CENTS].map(usd).concat('$5.99');
  for (const [d] of (body + js).matchAll(/\$\d{1,3}(?:,\d{3})*(?:\.\d+)?/g)) assert.ok(known.includes(d), d);
  const rates = new Set([...body.matchAll(/(\d+)%/g)].map((m) => Number(m[1])));
  assert.deepEqual([...rates].filter((n) => n !== R.RATE.floor && n !== R.RATE.top), []);
  assert.equal(R.CHILD_AGE_LIMIT, 13);
});

it('has one Play link, with its own campaign, after the questions', () => {
  const links = [...page.matchAll(/https:\/\/play\.google\.com[^"]+/g)];
  assert.equal(links.length, 1);
  assert.equal(links[0][0], 'https://play.google.com/store/apps/details?id=ai.lonexa.daycaredollars&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3Ddaycare-dollars-deductible');
  assert.ok(links[0].index > page.indexOf('<section id="faq">'));
});

it('questions match their markup; the page is in the sitemap, links to its sister pages and is linked from them', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  const faq = ld['@graph'].find((n) => n['@type'] === 'FAQPage');
  assert.deepEqual(faq.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  for (const f of ['', 'fsa-receipt/', 'provider-statement/', 'fsa-vs-child-care-credit/', 'daycare-expenses-turbotax/']) {
    assert.ok(page.includes(`href="/daycare-dollars/${f}"`), f);
    assert.ok(read(`daycare-dollars/${f}index.html`).includes(`href="/${DIR}"`), f);
  }
});

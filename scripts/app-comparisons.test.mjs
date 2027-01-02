/** The comparison pages: generated from the data file, sourced, dated and fair to the rivals. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES, feeCents, vendsoftMonthly, roundkeepMonthly } from '../data/app-comparisons.mjs';
import { render, playUrl } from './app-comparisons.mjs';
import { RULES } from './trainee-hours/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

for (const p of PAGES) {
  const file = `${p.slug}/${p.topic}/index.html`;
  const page = read(file);

  test(`${file} is what the generator writes`, () => assert.equal(page, render(p)));

  test(`${file}: every rival links out and is listed under Sources; ours is marked`, () => {
    const sources = page.slice(page.indexOf('id="sources"'));
    const rivals = p.rows.filter((r) => r.url);
    assert.ok(rivals.length >= 2);
    for (const r of rivals) assert.ok(sources.includes(`href="${r.url}"`), r.name);
    assert.equal(p.rows.filter((r) => r.name.endsWith('(ours)')).length, 1);
    assert.match(page, /We make one of these apps/);
    assert.match(page, /Features and prices checked \d+&nbsp;\w+&nbsp;\d{4}/);
    assert.doesNotMatch(sources.slice(0, sources.indexOf('</ul>')), new RegExp(p.pkg));
  });

  test(`${file}: one tagged Play button, and the app page links here`, () => {
    assert.equal(page.split(`href="${playUrl(p)}"`).length, 2);
    assert.ok(read(`${p.slug}/index.html`).includes(`href="/${p.slug}/${p.topic}/"`));
  });

  test(`${file}: FAQ markup matches the page; title and description fit a search result`, () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
    assert.equal(faq.length, p.faq.length);
    for (const [i, [q, a]] of p.faq.entries()) {
      assert.equal(faq[i].name, q);
      assert.equal(faq[i].acceptedAnswer.text, plain(a));
      assert.ok(page.includes(`<h3>${q}</h3>\n    <p>${a}</p>`));
    }
    assert.ok(p.title.length <= 65, `title ${p.title.length}`);
    assert.ok(p.description.length <= 165, `description ${p.description.length}`);
  });

  test(`${file}: every irs.gov, cdc.gov and bacb.com link is also a listed source`, () => {
    const sources = page.slice(page.indexOf('id="sources"'));
    for (const u of new Set(page.match(/https:\/\/www\.(?:irs\.gov|cdc\.gov|bacb\.com)\/[^"]+/g) ?? [])) assert.ok(sources.includes(u), u);
    if (p.disclaimer) assert.ok(page.includes(p.disclaimer));
  });
}

test('other companies’ Play links carry no Lonexa referrer', () => {
  for (const p of PAGES) for (const r of p.rows) assert.ok(!/referrer|utm_/.test(r.url ?? ''), r.name);
});

test('craft fair card fees: worked by hand', () => {
  // 2.6% of $20 is 52 cents, plus 15. PayPal: 45.8 + 9. SumUp: 52 + 10. Venmo: 38 + 10.
  for (const [k, cents] of [['square', 67], ['paypal', 54.8], ['sumup', 62], ['venmo', 48]]) assert.ok(Math.abs(feeCents(k, 20) - cents) < 1e-9, k);
  const page = read('booth-log/best-pos-for-craft-fairs/index.html');
  for (const s of ['$0.67', '$26.80', '$24.80', '$21.92', '$19.20', '$7.60 apart']) assert.ok(page.includes(s), s);
  assert.match(page, /<em>not<\/em> a POS/);
});

test('vending software prices: worked by hand', () => {
  assert.deepEqual([5, 10, 25, 26, 30].map(vendsoftMonthly), [19, 26.5, 49, 49, 49]);
  assert.deepEqual([5, 25, 26, 100].map(roundkeepMonthly), [19, 19, 49, 49]);
  const page = read('tallyvend/vending-machine-management-software/index.html');
  for (const s of ['$228', '$318', '$588']) assert.ok(page.includes(s), s);
});

test('BCBA fieldwork: the 2027 numbers are the ones the app checks', () => {
  const page = read('trainee-hours/best-bcba-fieldwork-tracker/index.html');
  const { supervised: s, concentrated: c } = RULES['2027'];
  const row = (label, f) => assert.ok(page.includes(`<tr><td>${label}</td><td>${f(s)}</td><td>${f(c)}</td></tr>`), label);
  row('Hours', (r) => `${r.monthMinMinutes / 60} to ${r.monthMaxMinutes / 60}`);
  row('Supervised share', (r) => `${r.supervisionPermille / 10}%`);
  row('Observed with a client', (r) => `${r.minObservationMinutes} minutes`);
  row('Group supervision', (r) => `At most ${r.groupMaxPermille / 10}% of supervised hours`);
  assert.ok(page.includes(`${s.totalHours.toLocaleString('en-US')} supervised or ${c.totalHours.toLocaleString('en-US')} concentrated hours, with at least ${s.unrestrictedMinPermille / 10}% of them unrestricted`));
});

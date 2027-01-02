/** /repair-count/kentucky-lemon-law/: the counter runs the app's code, and the page's numbers are the app's Kentucky numbers. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { countKentucky, pastMiles } from '../assets/repair-count/kentucky.js';
import { ruleFor } from './repair-count/states.ts';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('repair-count/kentucky-lemon-law/index.html');
const js = read('assets/repair-count/kentucky.js');
const body = page.slice(page.indexOf('<body'));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&[lr]dquo;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const KY = ruleFor('KY');

/** visits: [in, out, problem, miles] */
const count = (bought, miles, visits, today) =>
  countKentucky({ bought, miles, visits: visits.map(([i, o, problem, m]) => ({ in: i, out: o, problem, miles: m })) }, today);
const brief = (r) => r.rows.map((x) => [x.name, x.visits, x.visitsReached, x.days, x.daysReached]);

describe('the numbers, read in KRS 367.842 on 2027-01-02', () => {
  it('the app has the same ones', () => {
    assert.deepEqual([KY.attempts, KY.days, KY.dayKind, KY.daysPerDefect, KY.span], [4, 30, 'calendar', true, { months: 12, miles: 12000 }]);
    assert.equal(KY.url, 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=40103');
    assert.match(KY.notice, /manufacturer in writing/);
    for (const k of ['safety', 'total', 'finalTry', 'loanerDaysFree', 'pickupDayFree', 'daysSpan', 'firstWithin']) assert.equal(KY[k], undefined, k);
  });
  it('the opening gives them', () => {
    const lede = text(page.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]);
    for (const s of [`${KY.attempts} repairs of the same problem`, `${KY.days} days out of service for the same problem`, `${KY.span.months} months or 12,000 miles, whichever comes first`, 'does not cover used cars', 'new cars, trucks and vans']) assert.ok(lede.includes(s), s);
  });
});

describe('the counter, against counts made by hand', () => {
  it('counts visits and days for each problem apart', () => {
    const r = count('2026-06-01', '9,840', [
      ['2026-07-06', '2026-07-08', 'Shudder'], // 3 days
      ['2026-08-10', '2026-08-14', 'shudder '], // 5
      ['2026-09-01', '2026-09-01', 'Radio'], // 1
      ['2026-10-05', '2026-10-16', 'Shudder.'], // 12
    ], '2027-01-02');
    assert.deepEqual(brief(r), [['Shudder', 3, false, 20, false], ['Radio', 1, false, 1, false]]);
    assert.deepEqual([r.visitsLimit, r.daysLimit, r.window.limit.date, r.window.limit.odometer, r.window.closed, r.suitBy], [4, 30, '2027-06-01', 12000, false, '2028-06-01']);
  });
  it('reaches 4 visits at the fourth, and 30 days at the thirtieth', () => {
    const four = ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01'].map((d) => [d, d, 'Brakes']);
    assert.deepEqual(brief(count('2026-06-01', '5000', four.slice(0, 3), '2027-01-02')), [['Brakes', 3, false, 3, false]]);
    assert.deepEqual(brief(count('2026-06-01', '5000', four, '2027-01-02')), [['Brakes', 4, true, 4, false]]);
    assert.equal(count('2026-06-01', '5000', [['2026-09-01', '2026-09-29', 'x']], '2027-01-02').rows[0].daysReached, false); // 29
    assert.equal(count('2026-06-01', '5000', [['2026-09-01', '2026-09-30', 'x']], '2027-01-02').rows[0].daysReached, true); // 30
  });
  it('does not add up days for different problems', () => {
    const r = count('2026-06-01', '5000', [['2026-07-01', '2026-07-20', 'a'], ['2026-08-01', '2026-08-20', 'b']], '2027-01-02');
    assert.deepEqual(r.rows.map((x) => [x.days, x.daysReached]), [[20, false], [20, false]]);
  });
  it('the car still there: days run to today, the visit waits for pick-up, and day 30 is given', () => {
    const [row] = count('2026-06-01', '5000', [['2026-12-20', '', 'x']], '2027-01-02').rows;
    assert.deepEqual([row.visits, row.days, row.open, row.day30], [0, 14, true, '2027-01-18']);
  });
  it('leaves out what falls after 12 months', () => {
    const r = count('2025-06-01', '5000', [['2026-05-30', '2026-06-04', 'x'], ['2026-06-02', '2026-06-02', 'y']].slice(0, 1).concat([['2026-07-01', '2026-07-03', 'x']]), '2027-01-02');
    assert.deepEqual([r.rows[0].visits, r.rows[0].days, r.outside, r.window.closed], [1, 3, [2], true]); // May 30, 31 and June 1
  });
  it('leaves out what falls after 12,000 miles, and says when it can’t tell', () => {
    const v = [['2026-07-01', '2026-07-02', 'x', '11,999'], ['2026-08-01', '2026-08-02', 'x', '12,001'], ['2026-09-01', '2026-09-02', 'x', '']];
    const r = count('2026-06-01', '15000', v, '2027-01-02');
    assert.deepEqual([r.rows[0].visits, r.outside, r.milesUnknown, r.window.closed], [2, [2], [3], true]);
    assert.deepEqual([pastMiles('12,000'), pastMiles('12,001'), pastMiles('')], [false, true, false]);
  });
  it('takes one visit for two problems, entered twice', () => {
    const r = count('2026-06-01', '5000', [['2026-12-30', '', 'a'], ['2026-12-30', '', 'b']], '2027-01-02');
    assert.deepEqual(r.rows.map((x) => x.days), [4, 4]);
  });
  it('asks for what is missing and explains what is wrong', () => {
    assert.deepEqual(count('', '', [], '2027-01-02').missing, ['the purchase date', 'the mileage', 'one visit']);
    assert.deepEqual(count('2026-06-01', '1', [['2026-07-01', '', '']], '2027-01-02').missing, ['the problem for visit 1']);
    const ok = ['2026-07-01', '2026-07-09', 'x'];
    for (const [why, ...args] of [
      ['future purchase', '2027-02-01', '1', [ok]],
      ['year half typed', '0202-06-01', '1', [ok]],
      ['bad mileage', '2026-06-01', '12.5k', [ok]],
      ['before purchase', '2026-07-02', '1', [ok]],
      ['backwards', '2026-06-01', '1', [['2026-07-09', '2026-07-01', 'x']]],
      ['future visit', '2026-06-01', '1', [['2027-07-09', '', 'x']]],
      ['overlap', '2026-06-01', '1', [ok, ['2026-07-05', '2026-07-12', 'x']]],
      ['twice', '2026-06-01', '1', [ok, ok]],
      ['two open', '2026-06-01', '1', [['2026-07-01', '', 'x'], ['2026-08-01', '', 'x']]],
      ['more miles than now', '2026-06-01', '13000', [[...ok, '14000']]],
    ]) assert.equal(count(...args, '2027-01-02').errors?.length, 1, why);
  });
  it('sends and stores nothing, and never says what the car is', () => {
    assert.doesNotMatch(js, /fetch\(|XMLHttp|sendBeacon|localStorage|sessionStorage|indexedDB|cookie|innerHTML|location/);
    assert.doesNotMatch(page, /<form[^>]*\saction=/);
    assert.doesNotMatch(js.slice(js.indexOf('*/') + 2), /lemon|qualif|entitled/i);
  });
});

describe('the page', () => {
  it('leads with the disclaimer, before the headline', () => {
    const top = text(body.slice(0, body.indexOf('<h1')));
    for (const s of ['This is not a government site.', 'not affiliated with or endorsed by Kentucky, its attorney general, or any other state or agency', 'It is not legal advice.']) assert.ok(top.includes(s), s);
  });
  it('lists every official page it links as a full URL', () => {
    const sources = body.slice(body.indexOf('<section id="sources">'));
    const official = [...new Set([...body.matchAll(/href="(https:\/\/[^"]*ky\.gov\/[^"]*)"/g)].map((m) => m[1]))];
    assert.equal(official.length, 8);
    for (const u of [...official, 'https://www.kyjustice.org/topics/money-debt/kentuckys-vehicle-lemon-law', 'https://kybar.org/For-Public/Legal-Aid']) assert.ok(sources.includes(`<a href="${u}">${u}</a>`), u);
  });
  it('links only official, bar association and legal aid sites, and the Play page once', () => {
    const hosts = [...body.matchAll(/href="https:\/\/([^/"]+)/g)].map((m) => m[1]);
    const allowed = ['apps.legislature.ky.gov', 'www.ag.ky.gov', 'www.kyjustice.org', 'kybar.org', 'www.ardfky.org', 'www.klaid.org', 'lablaw.org', 'yourlegalaid.org', 'play.google.com'];
    assert.deepEqual([...new Set(hosts)].filter((h) => !allowed.includes(h)), []);
    assert.equal(hosts.filter((h) => h === 'play.google.com').length, 1);
    assert.ok(body.includes('utm_campaign%3Drepair-count-kentucky"'));
  });
  it('the questions shown are the ones in the structured data', () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('id="faq"')[1].matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
    assert.deepEqual(shown, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });
  it('gives the app’s price', () => assert.deepEqual(page.match(/US\$\d+\.\d\d/g), ['US$6.99']));
});

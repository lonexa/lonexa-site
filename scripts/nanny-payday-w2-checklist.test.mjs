/**
 * /nanny-payday/household-employer-w2-checklist/: leads with the disclaimer,
 * shows every official source in full, uses the same limits and dates as the
 * calculator, keeps ticks in the browser only, and names no app.
 *
 *   node --test scripts/nanny-payday-w2-checklist.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { KEY, readTicks } from '../assets/nanny-payday/w2-checklist.js';
import { moneyShort } from './nanny-payday/numbers.ts';
import { FUTA_QUARTER_TEST, FUTA_WAGE_CAP, MEDICARE_PER_100K, SS_PER_100K, TAX_YEARS } from './nanny-payday/rules.ts';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const PATH = '/nanny-payday/household-employer-w2-checklist/';
const page = read('nanny-payday/household-employer-w2-checklist/index.html');
const script = read('assets/nanny-payday/w2-checklist.js');
const body = page.slice(page.indexOf('<body'));
const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&[lr]dquo;/g, '"').replace(/&ndash;/g, '-').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const section = (id) => body.slice(body.indexOf(`<section id="${id}">`)).split('</section>')[0];
const links = (h) => [...new Set([...h.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]))];
const rules = TAX_YEARS[2026];
const day = (iso, opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric', ...opts }).format(new Date(`${iso}T00:00:00Z`));

/** Each step in order: its name, its date line and the pages it must cite. */
const STEPS = [
  ['ein', 'By February 1, 2027', ['irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number']],
  ['gather', 'Early January 2027', ['p926--2026.pdf']],
  ['fica', 'Before you fill in the W-2', ['p926--2026.pdf', 'ssa.gov/pubs/EN-05-10021.pdf']],
  ['futa', 'April 15, 2027', ['instructions/i1040sh']],
  ['ssa', 'January 12, 2027', ['ssa.gov/employer/navigate.htm']],
  ['jan', 'January 15, 2027', ['instructions/i1040sh']],
  ['give', 'Monday, February 1, 2027', ['instructions/iw2w3']],
  ['file', 'Monday, February 1, 2027', ['ssa.gov/employer/', 'instructions/iw2w3']],
  ['sch-h', 'Thursday, April 15, 2027', ['instructions/i1040sh']],
  ['keep', 'For at least 4 years', ['instructions/i1040sh']],
];

describe('household employer W-2 checklist', () => {
  it('leads with the disclaimer', () => {
    const top = text(body.slice(0, body.indexOf('<h1')));
    assert.match(top, /Disclaimer: This is not a government site and not tax or legal advice\./);
    assert.match(top, /no connection to the Internal Revenue Service \(IRS\), the Social Security Administration \(SSA\)/);
    assert.equal(links(body.slice(0, body.indexOf('<h1'))).length, 4);
  });

  it('every official link is in the source list, in full, with the date it was read', () => {
    const list = section('sources');
    const items = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    for (const li of items) {
      const [url] = links(li);
      assert.match(new URL(url).hostname, /(^|\.)(irs|ssa|ky|doleta)\.gov$/);
      assert.ok(li.includes(`<a href="${url}">${url}</a>`), `${url} is not shown in full`);
      assert.match(text(li), /Read December 26, 2026\.$/, url);
    }
    assert.equal(items.length, links(list).length);
    assert.deepEqual(links(body).sort(), links(list).sort());
    for (const needed of ['p926--2026.pdf', 'instructions/i1040sh', 'instructions/iw2w3', 'www.ssa.gov/employer/', 'www.ssa.gov/bso']) assert.ok(links(list).some((u) => u.includes(needed)), needed);
  });

  it('has the steps in order, each with its date and source', () => {
    const items = section('checklist').split('<li id="step-').slice(1);
    assert.deepEqual(items.map((h) => h.match(/data-step="([^"]+)"/)[1]), STEPS.map(([s]) => s));
    for (const [i, [step, when, urls]] of STEPS.entries()) {
      const h = items[i];
      assert.ok(h.includes(`id="t-${step}"`) && h.includes(`<label for="t-${step}">`), `${step}: label`);
      assert.ok(text(h.match(/class="w2-when"[^>]*>([\s\S]*?)<\/p>/)[1]).includes(when), `${step}: ${when}`);
      const src = h.slice(h.indexOf('class="w2-src"'));
      for (const u of urls) assert.ok(src.includes(u), `${step}: ${u}`);
    }
  });

  it('limits and dates are the ones the calculator uses, on the right weekdays', () => {
    const marks = [...page.matchAll(/data-rule="([^"]+)">([^<]+)</g)];
    assert.equal(marks.length, 4);
    const want = { '2026.ficaThreshold': rules.ficaThreshold, '2026.ssBase': rules.ssBase, futaQuarter: FUTA_QUARTER_TEST, futaCap: FUTA_WAGE_CAP };
    for (const [, key, shown] of marks) assert.equal(shown, moneyShort(want[key]), key);

    const due = [...page.matchAll(/data-due="(\w+)">([^<]+)</g)];
    assert.equal(due.length, 3);
    for (const [, key, shown] of due) assert.ok(shown.startsWith(day(rules[key], { weekday: 'long' })), `${key}: ${shown}`);
    const lede = text(body.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]);
    for (const iso of [rules.w2Due, rules.scheduleHDue]) assert.ok(lede.includes(day(iso, { weekday: 'long' })), iso);

    assert.equal(day('2027-01-31', { weekday: 'long' }), 'Sunday, January 31, 2027');
    assert.match(text(section('who')), /January 31, which is a Sunday in 2027/);
    // 20 days for SSA's mailed code, counted back from the due date.
    const start = new Date(Date.parse(`${rules.w2Due}T00:00:00Z`) - 20 * 86_400_000).toISOString().slice(0, 10);
    assert.ok(text(section('checklist')).includes(`By ${day(start)} to leave 20 days`));
    assert.equal(rules.instalments.at(-1).due, '2027-01-15');
    assert.ok(text(section('checklist')).includes(`The ${moneyShort(TAX_YEARS[2027].ficaThreshold)} you may see on IRS pages is the limit for 2027 pay`));
  });

  it('the late W-2 penalties are the 2026 instructions’ amounts', () => {
    assert.match(text(section('faq')), /\$60 if you file within 30 days of the due date, \$130 if you file after that but by August 1, and \$340 later than that or never/);
  });

  it('the worked example follows the box rules', () => {
    const wages = 52 * 100_00;
    const [ss, med] = [SS_PER_100K, MEDICARE_PER_100K].map((r) => (wages * r) / 100_000);
    const want = {
      withheld: { 1: wages, 3: wages, 4: ss, 6: med },
      paid: { 1: wages + ss + med, 3: wages, 4: ss, 6: med },
    };
    // 2026 has 52 Fridays.
    let fridays = 0;
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 86_400_000) if (new Date(t).getUTCDay() === 5) fridays += 1;
    assert.equal(fridays, 52);
    assert.ok(wages >= rules.ficaThreshold);
    const marks = [...page.matchAll(/data-ex="(\w+)\.(\d)">\$([\d,.]+)</g)];
    assert.equal(marks.length, 8);
    for (const [, who, box, shown] of marks) assert.equal(Math.round(Number(shown.replace(/,/g, '')) * 100), want[who][box], `${who} box ${box}`);
  });

  it('names, pitches and links no app', () => {
    assert.doesNotMatch(page + script, /Nanny Payday|play\.google|Google Play|Android|play:pitch|SoftwareApplication|\bapp\b/i);
    assert.doesNotMatch(page, /href="\/nanny-payday\/(privacy\/|terms\/)?"/);
  });

  it('sends nothing, stores only step names, and opens no browser dialogs', () => {
    assert.doesNotMatch(page, /<form|type="(text|number|email|submit)"|<textarea|<select/);
    assert.doesNotMatch(page + script, /fetch\(|sendBeacon|XMLHttpRequest|document\.cookie|\b(alert|confirm|prompt)\(/);
    assert.deepEqual([...script.matchAll(/setItem\(([^)]*\))/g)].map((m) => m[1]), ['KEY, JSON.stringify(ticks)']);
    assert.match(KEY, /2026/);
    const steps = STEPS.map(([s]) => s);
    assert.deepEqual(readTicks('["give","ein","gone"]', steps), ['ein', 'give']);
    for (const bad of [null, '', '{', '{"ein":1}', '"ein"', '7']) assert.deepEqual(readTicks(bad, steps), [], String(bad));
  });

  it('is linked to and from the calculator, and listed in the sitemap', () => {
    assert.ok(page.includes('href="/nanny-payday/nanny-tax-calculator/"'));
    assert.ok(read('nanny-payday/nanny-tax-calculator/index.html').includes(`href="${PATH}"`));
    assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai${PATH}</loc>`));
    assert.doesNotMatch(page, /noindex/);
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...section('faq').matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.ok(shown.length >= 5);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
});

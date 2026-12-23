/**
 * /work-months/trial-work-month-log/: the app's disclaimer first, every amount
 * equal to the app's rules, ssa.gov sources only, the log's columns, FAQ markup
 * that matches the page, and a log that sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { DISCLAIMER, RULES, TWP_SELF_EMPLOYED_HOURS } from './work-months/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('work-months/trial-work-month-log/index.html');
const js = read('assets/work-months/trial-log.js');
const body = html.slice(html.indexOf('<body'));
const plain = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const text = plain(body);
const usd = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;
const [y26, y27] = [RULES[2026], RULES[2027]];

it('shows the DISCLAIMER word for word before the h1', () => {
  assert.ok(body.slice(0, body.indexOf('<h1')).includes(DISCLAIMER));
});

it('answers with the app\'s 2026 and 2027 amounts, straight after the h1', () => {
  const lede = plain(html.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]);
  assert.ok(lede.startsWith(`If you get SSDI (Social Security disability), a month in 2026 counts as a trial work month when you earn more than ${usd(y26.twpCents)} before taxes. In 2027, it’s more than ${usd(y27.twpCents)}`), lede);
  assert.ok(text.includes(`over ${usd(y26.twpCents)} in 2026, or over ${usd(y27.twpCents)} in 2027`), 'the printed rule line');
  assert.ok(text.includes(`more than ${TWP_SELF_EMPLOYED_HOURS} hours`));
});

it('every dollar amount is one of the app\'s, or the Pro price', () => {
  const known = [y26, y27].flatMap((r) => [r.twpCents, r.sgaCents, r.sgaBlindCents]).map(usd);
  assert.ok(!known.includes('$NaN'));
  for (const m of html.matchAll(/\$\d[\d,]*(?:\.\d+)?/g)) assert.ok([...known, '$4.99'].includes(m[0]), m[0]);
  assert.match(text, /free download/);
  assert.match(text, /optional Pro unlock, US\$4\.99 once/);
});

it('every outside link but the Play button is an ssa.gov page in the Sources list, written out in full', () => {
  const links = [...body.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map((m) => m[1]);
  const outside = links.filter((u) => !u.startsWith('https://play.google.com/'));
  assert.equal(links.length - outside.length, 1, 'one Play button');
  const section = body.slice(body.indexOf('<section id="sources">'));
  for (const u of new Set(outside)) {
    assert.match(u, /^https:\/\/(www|secure|choosework)\.ssa\.gov\//);
    assert.ok(section.includes(`<a href="${u}">${u.replace('https://', '')}</a>`), u);
  }
});

it('the log has 12 lines with every column, labelled', () => {
  const rows = html.slice(html.indexOf('<tbody>'), html.indexOf('</tbody>')).match(/<tr>.*<\/tr>/g);
  assert.equal(rows.length, 12);
  rows.forEach((r, i) => {
    for (const c of ['month', 'employer', 'gross', 'hours', 'counts', 'count', 'notes']) assert.ok(r.includes(`data-col="${c}" aria-label="Line ${i + 1}, `), `line ${i + 1} ${c}`);
  });
});

it('sends and stores nothing: no form, no field names, no network or storage calls', () => {
  assert.doesNotMatch(body, /<form|\saction=|\sname=|type="submit"/);
  assert.doesNotMatch(html + js, /fetch\(|XMLHttp|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie/);
  assert.deepEqual([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]), ['/assets/work-months/trial-log.js']);
});

it('the FAQ markup matches the page', () => {
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(faq.mainEntity.length, 4);
  for (const q of faq.mainEntity) assert.ok(text.replace(/\s/g, '').includes((q.name + q.acceptedAnswer.text).replace(/\s/g, '')), q.name);
});

it('the main Work Months page links here, and the blank PDF exists', () => {
  assert.ok(read('work-months/index.html').includes('href="/work-months/trial-work-month-log/"'));
  assert.ok(read('work-months/trial-work-month-log/trial-work-month-log.pdf').startsWith('%PDF'));
});

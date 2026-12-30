/**
 * Self-employment on the Work Months pages: Social Security counts net earnings
 * (POMS DI 13010.060), so "gross" may only describe pay from a job.
 *
 *   node --test scripts/work-months-self-employed.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const plain = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const html = read('work-months/ssdi-2027-work-limits/index.html');

it('2027 limits page: a trial work month is gross pay from a job, or net earnings when self-employed', () => {
  assert.doesNotMatch(html, /gross earnings\s+over/);
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?"FAQPage"[\s\S]*?)<\/script>/)[1]);
  const answer = faq.mainEntity.find((q) => /trial work month/.test(q.name)).acceptedAnswer.text;
  for (const text of [answer, plain(html.slice(html.indexOf('<body')))]) assert.match(text, /gross pay from a job over .*self-employed,.* net earnings/);
});

it('2027 limits page: says how SGA and SSI treat self-employment, with each source', () => {
  const section = html.slice(html.indexOf('<h2 id="self-employed">'), html.indexOf('<h2>Which year'));
  assert.match(plain(section), /may not decide it alone/);
  assert.match(plain(section), /tax year’s net earnings equally among its months/);
  const sources = html.slice(html.indexOf('<h2 id="sources">'));
  for (const [, u] of section.matchAll(/href="(https:[^"]+)"/g)) assert.ok(sources.includes(`<a href="${u}">${u.replace('https://', '')}</a>`), u);
});

it('privacy policy names both kinds of amount', () => {
  assert.match(read('work-months/privacy/index.html').replace(/\s+/g, ' '), /gross pay or self-employed net earnings/);
});

it('app page: every trial work month rule names net self-employment earnings, in the text and the FAQ markup', () => {
  const app = read('work-months/index.html');
  assert.doesNotMatch(plain(app), /gross earnings|gross pay over|hours (of|in) self-employment/);
  const faq = [...app.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((x) => x['@type'] === 'FAQPage');
  const { name, acceptedAnswer } = faq.mainEntity.find((q) => /trial work month/.test(q.name));
  const shown = plain(app.slice(app.indexOf(`<h3>${name}</h3>`)).match(/<p>([\s\S]*?)<\/p>/)[1]);
  const rule = /if your gross pay from a job, or your net earnings from self-employment \(after business expenses\), is over \$1,270 in 2027 \(\$1,210 in 2026\), or if you work more than 80 hours in your business\./;
  for (const text of [acceptedAnswer.text, shown]) assert.match(text, rule);
  const body = plain(app.slice(app.indexOf('<body')));
  assert.match(body, /gross pay from a job \(or net self-employment earnings\) over \$1,270/);
  assert.match(body, /gross pay from a job, or net self-employment earnings, over that year’s trial work amount, or more than 80 hours in your business/);
  assert.ok(app.includes('href="https://secure.ssa.gov/poms.nsf/lnx/0413010060"'));
});

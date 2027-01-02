/** /thriftworth/goodwill-donation-without-receipt/: the IRS's own words, the example, the disclaimer and the links. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DISCLAIMER } from './thriftworth/sources.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const LINK = '/thriftworth/goodwill-donation-without-receipt/';
const page = read(`${LINK.slice(1)}index.html`);
const IRS = JSON.parse(read('data/thriftworth-without-receipt-irs.json'));
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const body = plain(page.slice(page.indexOf('<body>')));

test('every quotation is the IRS’s own wording', () => {
  const said = IRS.pages.flatMap((p) => p.says);
  const quotes = [...body.matchAll(/“([^”]+)”/g)].map((m) => m[1].replace(/,$/, ''));
  assert.equal(quotes.length, 6);
  for (const q of quotes) assert.ok(said.some((s) => s.includes(q)), q);
});

test('the answer comes first, then the disclaimer, before any heading', () => {
  const lede = page.indexOf('class="lede"');
  const note = page.indexOf(DISCLAIMER);
  assert.ok(lede > page.indexOf('</h1>') && note > lede && note < page.indexOf('<h2'));
  const answer = plain(page.slice(lede, page.indexOf('</p>', lede)));
  for (const part of ['no flat amount', 'less than $250', 'impractical', 'written acknowledgment']) assert.ok(answer.includes(part), part);
});

test('own records are offered only under $250', () => {
  const rows = [...page.matchAll(/<tr><td>([^<]*\$[^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ['Less than $250', '$250 to $500', 'Over $500, up to $5,000', 'Over $5,000']);
  assert.match(rows[0][3], /^Only if one was impractical to get/);
  for (const r of rows.slice(1)) {
    assert.equal(r[3], 'No', r[1]);
    assert.match(r[2], /acknowledgment/, r[1]);
  }
});

test('the example uses the guide’s low figure and adds up', () => {
  const [, count, each, total] = page.match(/data-example="(\d+)\|(\d+)">\$(\d+) /);
  const blouse = JSON.parse(read('data/thriftworth-values.json')).items.find((i) => i.slug === 'womens-blouse');
  assert.equal(Number(each), blouse.rows.find(([source]) => source === 'sa')[3]);
  assert.equal(Number(total), count * each);
  assert.ok(page.includes(`(${count} at $${each} each)`) && page.includes(`<td>${count} women`));
});

test('every .gov source is listed with its address, and one tagged Play button', () => {
  const sources = page.slice(page.indexOf('id="sources"'));
  for (const { url } of IRS.pages) assert.ok(sources.includes(`>${url}</a>`), url);
  for (const url of new Set(page.match(/https:\/\/www\.irs\.gov\/[^"<]+/g))) assert.ok(IRS.pages.some((p) => p.url === url), url);
  assert.equal([...page.matchAll(/play\.google\.com/g)].length, 1);
  assert.match(page, /id=ai\.lonexa\.thriftworth&amp;referrer=[^"]*utm_campaign%3Dthriftworth-goodwill-donation-without-receipt"/);
});

test('the FAQ markup says what the page says', () => {
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  assert.equal(faq.length, 4);
  for (const q of faq) assert.ok(page.includes(`<h3>${q.name}</h3>\n    <p>${q.acceptedAnswer.text}</p>`), q.name);
});

test('the related pages link here', () => {
  for (const p of ['', 'value/', 'bag-of-clothes-donation-value/', 'goodwill-donation-receipt/', 'donation-record-sheet/']) {
    assert.ok(read(`thriftworth/${p}index.html`).includes(`href="${LINK}"`), p);
  }
});

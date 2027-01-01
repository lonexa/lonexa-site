/** /tax-season/: the disclaimer leads, every government page is a full URL under Sources, and only live apps are pitched. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('tax-season/index.html');
const body = page.slice(page.indexOf('<body'));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const isGov = (url) => new URL(url).hostname.endsWith('.gov');

const APPS = {
  'vest-ledger': { pkg: 'ai.lonexa.vestledger', price: '9.99' },
  'daycare-dollars': { pkg: 'ai.lonexa.daycaredollars', price: '5.99' },
  thriftworth: { pkg: 'ai.lonexa.thriftworth', price: '7.99' },
};

it('opens with the disclaimer, before anything else on the page', () => {
  const start = '<div class="doc-inner">';
  const inner = body.slice(body.indexOf(start) + start.length).trimStart();
  assert.ok(inner.startsWith('<aside class="gov-disclaimer"'));
  const words = text(inner.slice(0, inner.indexOf('</aside>')));
  assert.match(words, /This is not a government site, and our apps are not government apps\./);
  assert.match(words, /not affiliated with, endorsed by or acting for the Internal Revenue Service \(IRS\) or any government agency/);
  assert.match(words, /not tax advice/);
});

it('shows every government page it links as a full URL under Sources', () => {
  const from = body.indexOf('<section id="sources">');
  const sources = body.slice(from, body.indexOf('</section>', from));
  const listed = [...sources.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.ok(listed.length >= 13);
  for (const [, href, shown] of listed) {
    assert.equal(shown, href);
    assert.ok(isGov(href), href);
  }
  const urls = listed.map((m) => m[1]);
  assert.equal(new Set(urls).size, urls.length, 'a source is listed twice');
  for (const [, href] of body.matchAll(/href="(https:[^"]+)"/g)) {
    if (!href.startsWith('https://play.google.com/')) assert.ok(urls.includes(href), `${href} is not under Sources`);
  }
});

it('pitches only the three apps, each on Google Play, at the price on its own page', () => {
  const pitched = [...body.matchAll(/play\.google\.com\/store\/apps\/details\?id=([\w.]+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(pitched, Object.values(APPS).map((a) => a.pkg).sort());
  const prices = [...body.matchAll(/US\$(\d+\.\d\d)/g)].map((m) => m[1]).sort();
  assert.deepEqual(prices, Object.values(APPS).map((a) => a.price).sort());
  for (const [slug, { pkg, price }] of Object.entries(APPS)) {
    const app = read(`${slug}/index.html`);
    assert.ok(app.includes(`details?id=${pkg}&amp;`), `${slug} has no Play button`);
    assert.ok(app.includes(`US$${price}`), `${slug} no longer shows US$${price}`);
  }
});

it('links only to those apps’ pages, and each app page links back', () => {
  const allowed = new Set([...Object.keys(APPS), 'guides', 'legal', '']);
  for (const [, slug] of body.matchAll(/href="\/([^/"]*)/g)) assert.ok(allowed.has(slug), slug);
  for (const slug of Object.keys(APPS)) assert.ok(read(`${slug}/index.html`).includes('href="/tax-season/"'), slug);
});

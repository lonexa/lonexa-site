/** /vest-ledger/espp-rsu-cost-basis-turbotax/: the example is the app's arithmetic, and every IRS link is a listed source. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { EXAMPLES, correctBasis, form8949 } from '../assets/vest-ledger/basis.js';

const DIR = 'vest-ledger/espp-rsu-cost-basis-turbotax/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (c) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

it('every example amount is what the app’s code returns', () => {
  const { result } = correctBasis(EXAMPLES.espp);
  const marks = [...page.matchAll(/data-calc="(\w+)">([^<]*)</g)];
  assert.equal(marks.length, 8);
  for (const [, key, shown] of marks) assert.equal(shown, key.length === 1 ? form8949(result)[key] : usd(result[key]), key);
});

it('opens with the app’s disclaimer and lists every IRS link, shown in full, under Sources', () => {
  const disclaimer = (html) => text(html.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)[0]).match(/^Disclaimer: .*?has the final word\./)[0];
  for (const f of [`${DIR}index.html`, 'vest-ledger/best-rsu-tracker-app/index.html']) assert.equal(disclaimer(read(f)), disclaimer(read('vest-ledger/index.html')), f);
  assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
  const sources = page.slice(page.indexOf('<section id="sources">'));
  const links = [...page.matchAll(/<a href="(https:\/\/www\.irs\.gov\/[^"]+)">([^<]*)<\/a>/g)];
  assert.ok(links.length >= 8);
  for (const [, href, shown] of links) {
    assert.equal(shown, href);
    assert.ok(sources.includes(`<a href="${href}">`), href);
  }
});

it('questions match their markup; the page is in the sitemap and linked from the app page', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  for (const f of ['vest-ledger/index.html', 'vest-ledger/espp-rsu-cost-basis-calculator/index.html']) assert.ok(read(f).includes(`href="/${DIR}"`), f);
});

/** /vest-ledger/adjusted-cost-basis-etrade-fidelity-schwab/: the example is the app's arithmetic, every outside link is a listed source, and the questions match their markup. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { EXAMPLES, correctBasis } from '../assets/vest-ledger/basis.js';

const DIR = 'vest-ledger/adjusted-cost-basis-etrade-fidelity-schwab/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (c) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

it('every example amount is what the app’s code returns', () => {
  const { result } = correctBasis(EXAMPLES.espp);
  const marks = [...page.matchAll(/data-calc="(\w+)">([^<]*)</g)];
  assert.equal(marks.length, 5);
  for (const [, key, shown] of marks) assert.equal(shown, usd(result[key]), key);
});

it('opens with the app’s disclaimer, and every outside link is under Sources', () => {
  const disclaimer = (html) => text(html.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)[0]).match(/^Disclaimer: .*?has the final word\./)[0];
  assert.equal(disclaimer(page), disclaimer(read('vest-ledger/index.html')));
  assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
  const body = page.slice(page.indexOf('<h1'));
  const sources = body.slice(body.indexOf('<section id="sources">'));
  const links = [...body.matchAll(/<a href="(https:\/\/[^"]+)">([^<]*)<\/a>/g)];
  assert.ok(links.length >= 15);
  for (const [, href, shown] of links) {
    assert.ok(sources.includes(`<a href="${href}">`), href);
    if (href.startsWith('https://www.irs.gov/')) assert.equal(shown, href);
  }
});

it('questions match their markup; the page is in the sitemap and linked from its sister pages', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  for (const f of ['', 'espp-rsu-cost-basis-calculator/', 'espp-rsu-cost-basis-turbotax/']) assert.ok(read(`vest-ledger/${f}index.html`).includes(`href="/${DIR}"`), f);
});

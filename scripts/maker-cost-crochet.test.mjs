/**
 * /maker-cost/crochet-pricing-calculator/: the calculator runs the app's code,
 * and every amount on the page is what that code returns.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { priceCrochet } from '../assets/maker-cost/crochet.js';
import { FILES, browserFile, target } from './maker-cost-crochet.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('maker-cost/crochet-pricing-calculator/index.html');
const APP = fileURLToPath(new URL('../lonexa-maker-cost/', ROOT));
const usd = (c) => `$${(c / 100).toFixed(2)}`;
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').trim();

const EXAMPLES = {
  hat: { skeinPrice: '7.99', skeinSize: '220', used: '130', extras: '0.50', hours: '2', rate: '15', markup: '0', market: '30' },
  toy: { skeinPrice: '4.99', skeinSize: '170', used: '60', extras: '1.25', hours: '1.5', rate: '15', markup: '0', market: '22' },
  blanket: { skeinPrice: '9.99', skeinSize: '400', used: '900', extras: '1', hours: '14', rate: '15', markup: '0', market: '120' },
};

describe('crochet pricing calculator', () => {
  it('cost.ts is the app’s file byte for byte', { skip: !existsSync(`${APP}src/domain/cost.ts`) && 'app repo not checked out' }, () => {
    assert.equal(read('scripts/maker-cost/cost.ts'), execFileSync('git', ['show', 'origin/main:src/domain/cost.ts'], { cwd: APP, encoding: 'utf8' }));
  });
  for (const f of ['index', 'pt']) {
    it(`i18n/${f}.ts is the app’s file byte for byte`, { skip: !existsSync(`${APP}src/i18n/${f}.ts`) && 'app repo not checked out' }, () => {
      assert.equal(read(`scripts/i18n/${f}.ts`), execFileSync('git', ['show', `origin/main:src/i18n/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
    });
  }
  for (const f of FILES) it(`the browser's ${f}.js is current`, () => assert.equal(read(target(f)), browserFile(f)));

  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="(\w+)\.(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('marks every example amount', () => assert.ok(marks.length >= 23, `${marks.length} marks`));
  for (const [, , ex, key, inner] of marks) {
    it(`${ex}.${key} = ${inner}`, () => {
      const want = key === 'market' ? Number(EXAMPLES[ex].market) * 100 : priceCrochet(EXAMPLES[ex])[key];
      assert.equal(inner, usd(want));
    });
  }
  it('the sums in the questions are right', () => {
    const hat = priceCrochet(EXAMPLES.hat);
    const triple = Math.round(hat.yarn) * 3;
    const left = triple - Math.round(hat.yarn) - hat.extras;
    for (const c of [hat.cost, triple, left, left / 2]) assert.ok(page.includes(usd(c)), usd(c));
    assert.equal((799 / 220).toFixed(1), '3.6');
  });
  it('handles empty, bad and impossible input', () => {
    assert.equal(priceCrochet({}).cost, 0);
    assert.ok(priceCrochet({ ...EXAMPLES.hat, hours: 'two' }).error);
    assert.ok(priceCrochet({ ...EXAMPLES.hat, hours: '-2' }).error);
    assert.ok(priceCrochet({ ...EXAMPLES.hat, skeinSize: '' }).error);
    assert.equal(priceCrochet({ ...EXAMPLES.hat, market: '' }).perHour, null);
    assert.ok(priceCrochet({ ...EXAMPLES.hat, market: '2' }).perHour < 0);
    assert.equal(priceCrochet({ ...EXAMPLES.hat, markup: '20' }).price, 4226);
  });
  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
  it('is in the sitemap and linked from /maker-cost/', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/maker-cost/crochet-pricing-calculator/</loc>'));
    assert.ok(read('maker-cost/index.html').includes('href="/maker-cost/crochet-pricing-calculator/"'));
  });
});

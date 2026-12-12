/**
 * /maker-cost/etsy-fees-2027/ must say what Etsy says and what Maker Cost computes.
 *
 *   node --test scripts/maker-cost-etsy-fees.test.mjs
 *
 * 1. scripts/maker-cost/fees.ts and money.ts are byte-for-byte the app's
 *    (lonexa-maker-cost, origin/main), when that repository is next door.
 * 2. The app's Etsy rates equal Etsy's published US rates, as read on Etsy's own
 *    pages and recorded in data/maker-cost-etsy-fees.json. If Etsy changes a fee,
 *    update the JSON, the page and the app together.
 * 3. Every amount marked data-calc on the page is what the app's netProfit()
 *    returns for that example; every data-rate is the recorded Etsy rate.
 * 4. The FAQPage JSON-LD matches the visible questions, the page is in the
 *    sitemap, and /maker-cost/ links to it.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import * as fees from './maker-cost/fees.ts';

const ROOT = new URL('../', import.meta.url);
const APP_DIR = fileURLToPath(new URL('../lonexa-maker-cost/', ROOT));
const HAVE_APP = existsSync(`${APP_DIR}src/domain/fees.ts`);
const DATA = JSON.parse(readFileSync(new URL('data/maker-cost-etsy-fees.json', ROOT), 'utf8'));
const PAGE_PATH = 'maker-cost/etsy-fees-2027/index.html';
const page = readFileSync(new URL(PAGE_PATH, ROOT), 'utf8');

const unescape = (s) =>
  s.replace(/&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html) => unescape(html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')).replace(/\s+/g, ' ').trim();
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
const pct1 = (x) => `${(Math.round(x * 10) / 10).toFixed(1)}%`;

describe('the copies are the app’s code', () => {
  for (const file of ['fees.ts', 'money.ts']) {
    it(`${file} matches lonexa-maker-cost origin/main byte for byte`, { skip: !HAVE_APP && 'app repo not checked out' }, () => {
      const theirs = execFileSync('git', ['-C', APP_DIR, 'show', `origin/main:src/domain/${file}`], { encoding: 'utf8' });
      const ours = readFileSync(new URL(`scripts/maker-cost/${file}`, ROOT), 'utf8');
      assert.equal(ours, theirs, `scripts/maker-cost/${file} has drifted from the app; copy it over and re-check the page`);
    });
  }
});

describe('the app’s Etsy rates are Etsy’s published US rates', () => {
  const us = DATA.us;
  it('listing fee', () => assert.equal(fees.ETSY.listingCents, us.listingCents));
  it('transaction fee', () => assert.equal(fees.ETSY.transactionPct, us.transactionPct));
  it('payment processing', () => assert.deepEqual(fees.ETSY.processing, { pct: us.processingPct, fixedCents: us.processingFixedCents }));
  it('Offsite Ads rate (shops under $10,000)', () => assert.equal(fees.ETSY.offsiteAdsPct, us.offsiteAdsPct));
  it('Offsite Ads cap', () => assert.equal(fees.ETSY.offsiteAdsCapCents, us.offsiteAdsCapCents));
});

/** Every value the page may show for an example, computed with the app's code. */
function computeExample(ex) {
  const settings = { ...fees.DEFAULT_FEE_SETTINGS, etsyOffsiteAd: ex.offsiteAd };
  const sale = { priceCents: ex.priceCents, shippingChargedCents: ex.shippingChargedCents, shippingCostCents: 0, itemCostCents: 0 };
  const r = fees.netProfit('etsy', sale, settings);
  const line = (prefix) => r.fees.find((f) => f.label.startsWith(prefix))?.cents;
  let offsite = line('Offsite Ads');
  let feesCents = r.feesCents;
  if (ex.offsitePct !== undefined) {
    // The app models one Offsite Ads rate (15%); the 12% tier is the same sum at 12%, same cap and rounding.
    const at = Math.min(DATA.us.offsiteAdsCapCents, Math.round((r.orderCents * ex.offsitePct) / 100));
    feesCents += at - offsite;
    offsite = at;
  }
  const net = r.orderCents - feesCents;
  return {
    order: usd(r.orderCents),
    listing: usd(line('Listing fee')),
    transaction: usd(line('Transaction fee')),
    processing: usd(line('Payment processing')),
    ...(offsite !== undefined && { offsite: usd(offsite) }),
    fees: usd(feesCents),
    net: usd(net),
    pct: pct1((feesCents / r.orderCents) * 100),
    kept: pct1((net / r.orderCents) * 100),
  };
}

describe('every worked-example amount is the app’s answer', () => {
  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="([\w]+)\.(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('the page marks the examples', () => assert.ok(marks.length >= 40, `only ${marks.length} data-calc marks`));
  for (const [, , ex, key, inner] of marks) {
    it(`${ex}.${key} = ${text(inner)}`, () => {
      assert.ok(DATA.examples[ex], `no example "${ex}" in data/maker-cost-etsy-fees.json`);
      const want = computeExample(DATA.examples[ex])[key];
      assert.ok(want !== undefined, `nothing computes ${ex}.${key}`);
      assert.equal(text(inner), want);
    });
  }
  it('each "N% of $X" working line uses the example’s order total', () => {
    for (const [ex, sale] of Object.entries(DATA.examples)) {
      const id = { sticker: 'sticker', candle: 'candle', print: 'print' }[ex];
      if (!id) continue;
      const section = page.split(`id="${id}"`)[1].split('</table>')[0];
      const order = usd(sale.priceCents + sale.shippingChargedCents);
      for (const m of section.matchAll(/(\d+(?:\.\d+)?)% of (\$[\d.]+)/g)) assert.equal(m[2], order, `${ex}: "${m[0]}"`);
    }
  });
});

describe('every rate on the page is Etsy’s', () => {
  const us = DATA.us;
  const want = {
    listing: usd(us.listingCents),
    transaction: `${us.transactionPct}%`,
    processing: `${us.processingPct}% + ${usd(us.processingFixedCents)}`,
    offsite: `${us.offsiteAdsPct}%`,
    offsite12: `${us.offsiteAdsPctOver10k}%`,
    offsiteCap: `$${us.offsiteAdsCapCents / 100}`,
    conversion: `${us.currencyConversionPct}%`,
  };
  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-rate="(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('the page marks the rates', () => assert.ok(marks.length >= 10));
  for (const [, , key, inner] of marks) it(`${key} = ${text(inner)}`, () => assert.equal(text(inner), want[key]));
  it('the checked date and the fee page URL are on the page', () => {
    assert.match(page, /12&nbsp;December&nbsp;2026/);
    assert.match(page, /href="https:\/\/www\.etsy\.com\/legal\/fees"/);
    assert.equal(DATA.checked, '2026-12-12');
  });
});

describe('page plumbing', () => {
  it('FAQPage JSON-LD matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@type'], 'FAQPage');
    const faq = page.split('<section id="faq">')[1].split('</section>')[0];
    const qs = [...faq.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.equal(qs.length, ld.mainEntity.length);
    ld.mainEntity.forEach((e, i) => {
      assert.equal(e.name.replace(/'/g, '’'), qs[i][0]);
      assert.equal(e.acceptedAnswer.text.replace(/'/g, '’'), qs[i][1]);
    });
  });
  it('is in the sitemap', () => {
    assert.match(readFileSync(new URL('sitemap.xml', ROOT), 'utf8'), /<loc>https:\/\/lonexa\.ai\/maker-cost\/etsy-fees-2027\/<\/loc>/);
  });
  it('/maker-cost/ links to it', () => {
    assert.match(readFileSync(new URL('maker-cost/index.html', ROOT), 'utf8'), /href="\/maker-cost\/etsy-fees-2027\/"/);
  });
});

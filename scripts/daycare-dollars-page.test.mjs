/**
 * /daycare-dollars/ must say what the Daycare Dollars app says, and nothing more.
 *
 *   node --test scripts/daycare-dollars-page.test.mjs
 *
 * 1. scripts/daycare-dollars/rules.ts is byte-for-byte the app's
 *    src/domain/rules.ts on origin/main (read with `git show`, so whichever
 *    branch is checked out in ../lonexa-daycare-dollars doesn't matter).
 *    When the app's file changes, copy it here and fix the page.
 * 2. The page shows the app's DISCLAIMER word for word near the top, and lists
 *    every SOURCE_LIST line ("label: url") with a link to its URL.
 * 3. Every dollar figure and percentage on the page (visible text and JSON-LD)
 *    is one rules.ts applies, or the $5.99 Pro price. The 2027 limit row equals
 *    what the app applies to tax year 2027.
 * 4. Price wording: Pro is one payment, never a subscription.
 * 5. Play button: "Coming soon to Google Play" and no store link until the app
 *    is live; once a store link is added, it must be the right package and the
 *    "coming soon" wording must be gone.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import * as R from './daycare-dollars/rules.ts';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const PAGE = 'daycare-dollars/index.html';
const PACKAGE = 'ai.lonexa.daycaredollars';
const PRO_PRICE = '5.99';

const html = read(PAGE);
const body = html.slice(html.indexOf('<body'));

function decode(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;|&lsquo;|’/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&frac12;/g, '½')
    .replace(/&middot;/g, '·')
    .replace(/&darr;/g, '↓')
    .replace(/&rarr;/g, '→')
    .replace(/&larr;/g, '←')
    .replace(/&copy;/g, '©');
}

/** Visible text: no comments, scripts or tags, entities decoded, spaces collapsed. */
const visibleText = (h) =>
  decode(h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

const text = visibleText(body);
const altText = [...body.matchAll(/\balt="([^"]*)"/g)].map((m) => decode(m[1])).join(' ');
const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const jsonText = JSON.stringify(jsonLd);
const metaText = [...html.matchAll(/<(?:title)>([^<]*)<\/title>|<meta [^>]*content="([^"]*)"/g)].map((m) => decode(m[1] ?? m[2])).join(' ');
const allText = [text, altText, jsonText, metaText].join(' ');

const hrefs = new Set([...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => decode(m[1])));

const dollars = (c) => (c / 100).toLocaleString('en-US');

/** Lowest income at which the credit rate reaches RATE.middle, from RATE alone. */
function middleRateStartsOver() {
  const steps = R.RATE.top - R.RATE.middle;
  return R.RATE.firstThreshold + (steps - 1) * R.RATE.firstStep; // rate is RATE.middle for income over this
}

/** The limit the app applies to a tax year (engine.ts fsaLimit, written from rules.ts constants). */
const limitFor = (year, mfs) =>
  year >= R.FSA_LIMIT_FIRST_YEAR ? (mfs ? R.FSA_LIMIT_MFS_CENTS : R.FSA_LIMIT_CENTS) : (mfs ? R.FSA_LIMIT_OLD_MFS_CENTS : R.FSA_LIMIT_OLD_CENTS);

describe('scripts/daycare-dollars/rules.ts', () => {
  const dir = fileURLToPath(new URL('../lonexa-daycare-dollars', ROOT));
  let theirs = null;
  if (existsSync(dir)) {
    try {
      theirs = execFileSync('git', ['-C', dir, 'show', 'origin/main:src/domain/rules.ts'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { theirs = null; }
  }
  it('matches lonexa-daycare-dollars origin/main:src/domain/rules.ts', { skip: theirs === null && 'lonexa-daycare-dollars not next to this repo' }, () => {
    assert.equal(read('scripts/daycare-dollars/rules.ts'), theirs,
      'scripts/daycare-dollars/rules.ts differs from the app: copy it over and update /daycare-dollars/');
  });

  it('has the 7 .gov sources the Play listing cites', () => {
    assert.equal(R.SOURCE_LIST.length, 7);
    for (const s of R.SOURCE_LIST) assert.match(s.url, /^https:\/\/www\.(irs|govinfo)\.gov\//, s.url);
  });

  it('the derived 35% threshold is the one rules.ts states in words', () => {
    // rules.ts credit-rate card: "35% (joint income over $43,000 ...)"
    const stated = R.SOURCES.find((s) => s.id === 'credit-rate').plain;
    assert.ok(stated.includes(`over $${middleRateStartsOver().toLocaleString('en-US')}`), stated);
  });
});

describe(PAGE, () => {
  it('shows the DISCLAIMER word for word, near the top', () => {
    const at = text.indexOf(R.DISCLAIMER);
    assert.ok(at >= 0, 'the page does not show the app\'s DISCLAIMER text');
    assert.ok(at < text.length / 10, 'the disclaimer is not near the top');
    assert.match(body.slice(0, body.indexOf('<h1')), /class="gov-disclaimer"/, 'the disclaimer box must come before the h1');
  });

  it('lists every SOURCE_LIST line with its link, under a Sources heading', () => {
    assert.match(html, /<section id="sources">[\s\S]*?<h2>Sources<\/h2>/);
    const section = html.slice(html.indexOf('<section id="sources">'));
    const sourceText = visibleText(section.slice(0, section.indexOf('</section>')));
    for (const s of R.SOURCE_LIST) {
      assert.ok(hrefs.has(s.url), `no link to ${s.url}`);
      assert.ok(sourceText.includes(`${s.label}: ${s.url.replace(/^https:\/\//, '')}`), `Sources line missing or reworded: ${s.label}`);
    }
  });

  it('every dollar figure is from rules.ts or the Pro price', () => {
    const allowed = new Set([
      R.FSA_LIMIT_CENTS, R.FSA_LIMIT_MFS_CENTS, R.FSA_LIMIT_OLD_CENTS, R.FSA_LIMIT_OLD_MFS_CENTS,
      R.CREDIT_CAP_ONE_CENTS, R.CREDIT_CAP_TWO_CENTS,
    ].map(dollars));
    for (const n of [R.RATE.firstThreshold, R.RATE.firstStep, R.RATE.secondThreshold.joint, R.RATE.secondThreshold.other,
      R.RATE.secondStep.joint, R.RATE.secondStep.other, middleRateStartsOver()]) allowed.add(n.toLocaleString('en-US'));
    allowed.add(PRO_PRICE);
    const found = [...allText.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)].map((m) => m[1]);
    assert.ok(found.length > 20, `only ${found.length} dollar figures found`);
    const strays = [...new Set(found.filter((f) => !allowed.has(f)))];
    assert.deepEqual(strays, [], `dollar figures not in rules.ts: ${strays.join(', ')}`);
  });

  it('every percentage is a credit rate from rules.ts', () => {
    const allowed = new Set([R.RATE.top, R.RATE.middle, R.RATE.floor].map(String));
    const found = [...allText.matchAll(/(\d+(?:\.\d+)?)\s?%/g)].map((m) => m[1]);
    const strays = [...new Set(found.filter((f) => !allowed.has(f)))];
    assert.deepEqual(strays, [], `percentages not in rules.ts: ${strays.join(', ')}`);
  });

  it('the limits table is what the app applies to each tax year', () => {
    const rows = [...html.matchAll(/<tr><td>([^<]+)<\/td><td>\$([\d,]+)<\/td><td>\$([\d,]+)<\/td><\/tr>/g)];
    assert.equal(rows.length, 3);
    for (const [, year, household, mfs] of rows) {
      const y = year === 'Before 2026' ? R.FSA_LIMIT_FIRST_YEAR - 1 : Number(year);
      assert.equal(household, dollars(limitFor(y, false)), `${year} household`);
      assert.equal(mfs, dollars(limitFor(y, true)), `${year} married filing separately`);
    }
    assert.match(html, /<h2>The dependent care FSA limit for 2027 is \$([\d,]+)\.<\/h2>/);
    assert.equal(html.match(/limit for 2027 is \$([\d,]+)\.<\/h2>/)[1], dollars(limitFor(2027, false)));
  });

  it('states the age limit and grace period from rules.ts', () => {
    assert.ok(text.includes(`under ${R.CHILD_AGE_LIMIT}`));
    assert.ok(text.includes(`${R.CHILD_AGE_LIMIT}th birthday`));
    assert.equal(R.MAX_GRACE_MONTHS, 2.5);
    assert.ok(text.includes('up to 2½ months'));
  });

  it('describes Pro as one payment, never a subscription', () => {
    const subs = [...allText.matchAll(/[^.]*subscri[^.]*/gi)].map((m) => m[0]);
    for (const s of subs) assert.match(s, /\b(not a|no) subscription/i, `subscription wording: "${s.trim()}"`);
    assert.ok(/US\$5\.99 (payment|once)/.test(text), 'Pro price must read as one payment');
    assert.equal(jsonLd[0].offers.find((o) => o.price !== '0').price, PRO_PRICE);
    assert.doesNotMatch(allText, /per (month|year)|\/mo\b|monthly|annually|free trial/i);
  });

  it('Play button: coming soon until live, then the right store link', () => {
    const play = [...hrefs].filter((h) => h.includes('play.google.com'));
    if (play.length === 0) {
      assert.ok(text.includes('Coming soon to Google Play'), 'no store link, so it must say "Coming soon to Google Play"');
    } else {
      for (const h of play) assert.ok(h.includes(`id=${PACKAGE}`), h);
      assert.ok(!/coming soon/i.test(text), 'store link added: remove the "coming soon" wording');
    }
  });

  it('links only to its own pages, /guides/ and in-page anchors on lonexa.ai', () => {
    hrefs.delete('/tax-season/'); // the one page shared by the three tax apps
    const internal = [...hrefs].filter((h) => h.startsWith('/') || h.startsWith('#'));
    for (const h of internal) assert.match(h, /^(\/|\/guides\/|\/daycare-dollars\/(privacy|terms|fsa-receipt|provider-statement|fsa-vs-child-care-credit|daycare-expenses-turbotax|is-daycare-tax-deductible)\/|#[a-z0-9-]+)$/, h);
  });
});

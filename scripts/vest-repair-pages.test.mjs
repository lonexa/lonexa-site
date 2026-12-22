/**
 * The Vest Ledger and Repair Count pages quote government rules, so each must
 * open with its app's disclaimer, word for word, and list every official page
 * the app uses as a full URL.
 *
 *   node --test scripts/vest-repair-pages.test.mjs
 *
 * The app's own store listing is read too when its repository is next to this one.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const plain = (s) => s.replace(/&rsquo;|’/g, "'").replace(/&nbsp;/g, ' ').replace(/&darr;/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const text = (html) => plain(html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ''));

const stateSources = read('content/repair-count/sources.md');

const PAGES = [
  {
    slug: 'vest-ledger',
    price: '9.99',
    disclaimer: 'Vest Ledger is not a government app. It is not affiliated with, endorsed by or acting for the Internal Revenue Service (IRS) or any government agency. It is not tax advice: every figure is worked out from what you type, and a tax professional or the IRS has the final word.',
    sources: ['publications/p525', 'publications/p551', 'forms-pubs/about-form-3922', 'instructions/i8949', 'publications/p15'].map((p) => `https://www.irs.gov/${p}`),
    count: 5,
  },
  {
    slug: 'repair-count',
    price: '6.99',
    // The listing's wording, which is shorter than the app's own (the one in content/repair-count/sources.md).
    disclaimer: 'Repair Count is not a government app and does not represent any state, attorney general or government agency. It is not affiliated with or endorsed by them, and it is not legal advice.',
    // 47 state pages, plus the federal holidays behind business days.
    sources: [...[...stateSources.matchAll(/^\[[^\]]+\]\((https:\/\/[^)]+)\)$/gm)].map((m) => m[1]), 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/'],
    count: 48,
  },
];

/** The app's committed store listing, or null when that repository is not here. */
function listing(slug) {
  try {
    return execFileSync('git', ['-C', fileURLToPath(new URL(`../lonexa-${slug}`, ROOT)), 'show', 'origin/main:store/listing.md'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

for (const { slug, price, disclaimer, sources, count } of PAGES) {
  describe(`/${slug}/`, () => {
    const html = read(`${slug}/index.html`);
    const body = html.slice(html.indexOf('<body'));

    it('leads with the disclaimer, before the headline', () => {
      assert.ok(text(body.slice(0, body.indexOf('<h1'))).includes(`Disclaimer: ${disclaimer}`));
    });

    it(`lists all ${count} sources as full URLs`, () => {
      assert.equal(sources.length, count);
      const section = body.slice(body.indexOf('<section id="sources">'));
      const list = plain(section.slice(0, section.indexOf('</section>')));
      for (const url of sources) assert.ok(list.includes(`<a href="${url}">${url}</a>`), url);
    });

    it('the questions shown are the ones in the structured data', () => {
      const faq = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'FAQPage');
      const shown = [...html.slice(html.indexOf('id="faq"')).matchAll(/<h3>([\s\S]*?)<\/h3><\/div>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.deepEqual(shown, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
    });

    it('Pro is one payment at the price in the store listing', () => {
      assert.ok(html.includes(`"price": "${price}"`));
      for (const [, p] of html.matchAll(/US\$(\d+\.\d\d)/g)) assert.equal(p, price);
      assert.ok(text(body).includes('not a subscription'));
    });

    const md = listing(slug);
    it('agrees with the app\'s store listing', { skip: md === null && `lonexa-${slug} is not next to this repository` }, () => {
      const full = md.split('## Full description')[1].split('\n## ')[0];
      assert.ok(plain(full).includes(`DISCLAIMER: ${disclaimer}`), 'the disclaimer changed');
      assert.ok(full.includes(`$${price}`), 'the price changed');
      for (const [url] of full.matchAll(/https:\/\/\S+/g)) {
        if (url.startsWith('https://lonexa.ai/')) assert.ok(html.includes(`href="${url.slice('https://lonexa.ai'.length)}"`), url);
        else assert.ok(sources.includes(url), `the listing cites ${url}`);
      }
    });
  });
}

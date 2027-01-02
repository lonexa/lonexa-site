/**
 * An app whose Google Play title no longer contains its own name carries a
 * `storeName` in build.mjs. The site must lead with that title, and say once
 * what the installed app is called.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const apps = [...read('build.mjs').matchAll(/slug: '([^']+)',\n(?:\s+play: '[^']+',\n)?\s+name: '([^']+)',\n\s+storeName: '([^']+)',/g)]
  .map(([, slug, name, storeName]) => ({ slug, name, storeName }));

/** As it appears in HTML; structured data keeps the plain name. */
const esc = (s) => s.replace(/&/g, '&amp;');

describe('Google Play names', () => {
  it('finds every storeName in build.mjs', () => {
    assert.ok(apps.length > 0);
    assert.equal(apps.length, read('build.mjs').match(/^\s+storeName: /gm).length);
  });
  for (const { slug, name, storeName } of apps) {
    it(`${slug} is called ${storeName}`, () => {
      const home = read('index.html');
      assert.ok(home.includes(`<h3><a href="/${slug}/">${esc(storeName)}</a></h3>`), 'homepage card');
      assert.ok(!home.includes(name), `homepage still says ${name}`);

      const page = read(`${slug}/index.html`);
      assert.ok(page.includes(`<title>${esc(storeName)}`), 'page title');
      assert.ok(page.includes(`"name": "${storeName}",\n  "alternateName": "${name}"`), 'structured data');
      assert.ok(page.includes(`the app is called ${name} on your phone`), 'installed name');

      assert.ok(read('legal/index.html').includes(`<strong>${esc(storeName)}</strong> (${name} on your phone)`), 'legal list');
    });
  }

  it('the ThriftWorth value and bag pages use the Google Play name', () => {
    const { name, storeName } = apps.find((a) => a.slug === 'thriftworth');
    const items = JSON.parse(read('data/thriftworth-values.json')).items.map((i) => `value/${i.slug}/`);
    for (const dir of ['bag-of-clothes-donation-value/', 'value/', ...items]) {
      const page = read(`thriftworth/${dir}index.html`);
      assert.ok(page.includes(`<a href="/thriftworth/">${esc(storeName)}</a>`), `${dir} link to the app`);
      const left = page
        .replace(`${name} does not represent a government entity`, '') // the app's own disclaimer, word for word
        .replace(`Once installed, it is called ${name} on your phone.`, '')
        .replace(`${name} is the name on your phone of our app`, '');
      assert.ok(!left.includes(name), `${dir} still says ${name}`);
    }
  });

  it('the vending collection sheet uses the Google Play name', () => {
    const { name, storeName } = apps.find((a) => a.slug === 'tallyvend');
    const page = read('tallyvend/collection-sheet/index.html');
    assert.ok(page.includes(`<a href="/tallyvend/">${esc(storeName)}</a>`), 'link to the app');
    const installed = `Once installed, it is called ${name} on your phone.`;
    assert.ok(page.includes(installed), 'installed name');
    assert.ok(!page.replace(installed, '').includes(name), `still says ${name}`);
  });

  // What the page says once about the installed name; anything else must be the app's own disclaimer.
  for (const [slug, topic, installed] of [
    ['vest-ledger', '', 'Once installed, the app is called Vest Ledger on your phone.'],
    ['vest-ledger', 'espp-rsu-cost-basis-calculator/', 'Once installed, it is called Vest Ledger on your phone.'],
    ['vest-ledger', 'espp-rsu-cost-basis-turbotax/', 'Once installed, it is called Vest Ledger on your phone.'],
    ['vest-ledger', 'adjusted-cost-basis-etrade-fidelity-schwab/', 'Once installed, it is called Vest Ledger on your phone.'],
    ['vest-ledger', 'form-3922/', 'Once installed, it is called Vest Ledger on your phone.'],
    ['vest-ledger', 'best-rsu-tracker-app/', 'On your phone it is called Vest Ledger.'],
    ['repair-count', '', 'Once installed, the app is called Repair Count on your phone.'],
    ['repair-count', 'lemon-law-by-state/', 'Once installed, it is called Repair Count on your phone.'],
    ['repair-count', 'kentucky-lemon-law/', 'Once installed, it is called Repair Count on your phone.'],
    ['repair-count', 'dealership-has-had-my-car-for-a-month/', 'Once installed, it is called Repair Count on your phone.'],
    ['tallyvend', 'vending-machine-management-software/', 'On the phone the app is called Tallyvend.'],
  ]) {
    it(`/${slug}/${topic} leads with the Google Play name and gives the installed name once`, () => {
      const { name, storeName } = apps.find((a) => a.slug === slug);
      const page = read(`${slug}/${topic}index.html`);
      if (topic) assert.ok(page.includes(`<a class="backlink" href="/${slug}/">&larr; ${esc(storeName)}</a>`), 'link to the app');
      if (/^(best-|vending-)/.test(topic)) assert.ok(page.includes(`<strong>${esc(storeName)} (ours)</strong>`), 'comparison table');
      assert.equal(page.split(installed).length, 2, 'installed name, once');
      const left = page
        .replace(installed, '')
        .replace(`"alternateName": "${name}"`, '')
        .replace(`<strong>Disclaimer:</strong> ${name} is not a government app`, '');
      assert.ok(!left.includes(name), `still says ${name}`);
    });
  }
});

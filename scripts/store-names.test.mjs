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
});

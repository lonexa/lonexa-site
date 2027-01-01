/**
 * Pages in LISTINGS open their own version of the store page.
 *
 *   node --test scripts/play-listings.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LISTINGS, playListing } from './play-switch.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

for (const [dir, name] of Object.entries(LISTINGS)) {
  it(`${dir} links to the "${name}" version`, () => {
    assert.match(name, /^[a-z0-9._~-]+$/, 'a name Google Play takes');
    const html = readFileSync(`${ROOT}${dir}index.html`, 'utf8');
    const ours = [...html.matchAll(/href="https:\/\/play\.google\.com\/store\/apps\/details\?id=ai\.lonexa\.[^"]*"/g)];
    assert.ok(ours.length > 0, 'has a Play link');
    for (const [href] of ours) assert.ok(href.includes(`&amp;listing=${name}&amp;referrer=`), href);
  });
}

it('other pages link to the normal store page', () => assert.equal(playListing('booth-log/'), ''));

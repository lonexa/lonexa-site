/**
 * Pages in LISTINGS open their own version of the store page.
 *
 *   node --test scripts/play-listings.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LISTINGS, listingFor, playListing } from './play-switch.mjs';
import { ownContent } from './sitemap-dates.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

for (const [dir, names] of Object.entries(LISTINGS)) {
  it(`${dir} links to ${JSON.stringify(names)}`, () => {
    const html = readFileSync(`${ROOT}${dir}index.html`, 'utf8');
    const ours = [...html.matchAll(/href="https:\/\/play\.google\.com\/store\/apps\/details\?id=(ai\.lonexa\.\w+)[^"]*"/g)];
    assert.ok(ours.length > 0, 'has a Play link');
    for (const [href, pkg] of ours) {
      const name = listingFor(dir, pkg);
      if (typeof names === 'object' && !(pkg in names)) {
        assert.ok(!href.includes('listing='), href);
        continue;
      }
      assert.match(name ?? '', /^[a-z0-9._~-]+$/, `a name Google Play takes, for ${pkg}`);
      assert.ok(href.includes(`&amp;listing=${name}&amp;referrer=`), href);
    }
    if (typeof names === 'object') for (const pkg of Object.keys(names)) assert.ok(ours.some(([, p]) => p === pkg), `links to ${pkg}`);
  });
}

it('other pages link to the normal store page', () => assert.equal(playListing('booth-log/'), ''));

it('national time standards pages use the swim version, Kentucky cuts the normal page', () => {
  assert.equal(listingFor('cut-chaser/times/'), 'time-standards');
  assert.equal(listingFor('cut-chaser/times/girls-11-12/'), 'time-standards');
  assert.equal(listingFor('cut-chaser/times/kentucky/'), undefined);
  assert.equal(listingFor('cut-chaser/times/kentucky/11-12/'), undefined);
});

it("an embedded calculator uses its full page's version", () => {
  assert.equal(listingFor('embed/trainee-hours-2027-fieldwork-checker/'), 'fieldwork-2027');
  assert.equal(listingFor('embed/booth-log-guides/'), 'profit-per-hour');
  assert.equal(listingFor('embed/tubkeeper-dose/'), undefined);
});

it('a new store page version is not a new date in the sitemap', () => {
  const link = (extra) => `<p>Text</p><a href="https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser${extra}&amp;referrer=x">Get it</a>`;
  assert.equal(ownContent(link('&amp;listing=time-standards')), ownContent(link('')));
  assert.notEqual(ownContent(link('').replace('Text', 'New text')), ownContent(link('')));
});

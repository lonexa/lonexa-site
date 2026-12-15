/**
 * Every Work Months page must carry the app's not-a-government-app disclaimer
 * and link every source in the app's SOURCE_LIST.
 *
 *   node --test scripts/work-months-sources.test.mjs
 *
 * Google Play rejected Work Months on 2026-12-13 under the Misleading Claims
 * policy ("Insufficient Sources Provided"). The app's fix (lonexa-work-months
 * cde173d) puts DISCLAIMER and SOURCE_LIST in src/domain/rules.ts; the website
 * must say the same thing as the app and its store listing.
 *
 * 1. scripts/work-months/rules.ts is byte-for-byte the app's
 *    src/domain/rules.ts, when that repository sits next to this one.
 *    When the app's file changes, copy it here and fix the pages.
 * 2. Each Work Months page (product page, 2027 limits page, privacy, terms)
 *    shows DISCLAIMER word for word near the top and links every SOURCE_LIST URL.
 * 3. The Daycare Dollars terms page carries that app's disclaimer.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DISCLAIMER, SOURCE_LIST } from './work-months/rules.ts';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const APP_RULES = fileURLToPath(new URL('../lonexa-work-months/src/domain/rules.ts', ROOT));

const PAGES = [
  'work-months/index.html',
  'work-months/ssdi-2027-work-limits/index.html',
  'work-months/privacy/index.html',
  'work-months/terms/index.html',
];

/** Visible text: no comments, scripts or tags, entities that matter decoded, spaces collapsed. */
function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
}

const hrefs = (html) =>
  new Set([...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')));

describe('Work Months sources and disclaimer', () => {
  it('SOURCE_LIST is the 17 sources the app ships', () => {
    assert.ok(SOURCE_LIST.length >= 17, `only ${SOURCE_LIST.length} sources`);
    for (const s of SOURCE_LIST) assert.match(s.url, /^https:\/\/(www|secure)\.ssa\.gov\//, s.url);
  });

  it('the vendored rules.ts matches the app', { skip: !existsSync(APP_RULES) && 'lonexa-work-months not next to this repo' }, () => {
    assert.equal(read('scripts/work-months/rules.ts'), readFileSync(APP_RULES, 'utf8'),
      'scripts/work-months/rules.ts differs from lonexa-work-months/src/domain/rules.ts: copy it over and update the pages');
  });

  for (const page of PAGES) {
    describe(page, () => {
      const html = read(page);

      it('links every SOURCE_LIST URL', () => {
        const links = hrefs(html);
        const missing = SOURCE_LIST.filter((s) => !links.has(s.url)).map((s) => s.url);
        assert.deepEqual(missing, [], `${page} is missing ${missing.length} source link(s)`);
      });

      it('shows the disclaimer word for word, near the top', () => {
        const text = visibleText(html.slice(html.indexOf('<body')));
        const at = text.indexOf(DISCLAIMER);
        assert.ok(at >= 0, `${page} does not show the app's DISCLAIMER text`);
        assert.ok(at < text.length / 4, `${page}: the disclaimer is not near the top`);
      });

      it('has a Sources heading', () => {
        assert.match(html, /<h2[^>]*>Sources<\/h2>|id="sources"/);
      });
    });
  }
});

describe('Daycare Dollars disclaimer', () => {
  it('the terms page says it is not a government app and not affiliated with the IRS, an FSA administrator or an employer', () => {
    const text = visibleText(read('daycare-dollars/terms/index.html'));
    assert.match(text, /Daycare Dollars is not a government app\. It has no affiliation with the IRS, the U\.S\. Treasury or any government agency, or with any FSA administrator or employer\./);
  });
});

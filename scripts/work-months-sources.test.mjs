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
 *    src/domain/rules.ts (origin/main), when that repository sits next to this one.
 *    When the app's file changes, copy it here and fix the pages.
 * 2. Each Work Months page (product page, 2027 limits page, privacy, terms)
 *    shows DISCLAIMER word for word near the top and links every SOURCE_LIST URL.
 * 3. The same pattern for the other apps whose pages cite official rules or
 *    figures (added 2026-12-15, matching each app's Play listing and in-app text):
 *    - ThriftWorth: scripts/thriftworth/{sources,guide,rules,money}.ts are the
 *      app's src/domain files from release/1.1.0-production (the 1.1.1 Play
 *      Misleading Claims fix, 7dd50d3). The product page shows DISCLAIMER and
 *      links every SOURCE_LIST URL.
 *    - Daycare Dollars: scripts/daycare-dollars/rules.ts is the app's
 *      src/domain/rules.ts (main). The terms page shows DISCLAIMER and links
 *      every SOURCE_LIST URL.
 *    - Trainee Hours: scripts/trainee-hours/rules.ts is the app's
 *      src/domain/rules.ts (main). The app has no DISCLAIMER constant; its
 *      not-affiliated line is the last paragraph of store/listing.md, checked
 *      below against that file. The product page and the 2027 rules page show
 *      it and link every SOURCES URL.
 *    - Nanny Payday: scripts/nanny-payday/rules.ts is the app's
 *      src/domain/rules.ts (main), and so are numbers, pay, tax and estimate.
 *      The product page and both legal pages show DISCLAIMER and link every
 *      SOURCE_LIST URL.
 *    When an app's file changes, copy it here and fix the pages.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DISCLAIMER, SOURCE_LIST } from './work-months/rules.ts';
import { DISCLAIMER as TW_DISCLAIMER, SOURCE_LIST as TW_SOURCE_LIST } from './thriftworth/sources.ts';
import { DISCLAIMER as DD_DISCLAIMER, SOURCE_LIST as DD_SOURCE_LIST } from './daycare-dollars/rules.ts';
import { DISCLAIMER as NP_DISCLAIMER, SOURCE_LIST as NP_SOURCE_LIST } from './nanny-payday/rules.ts';
import { SOURCES as TH_SOURCES } from './trainee-hours/rules.ts';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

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
    .replace(/&rsquo;|\u2019/g, "'")
    .replace(/\s+/g, ' ');
}

const hrefs = (html) =>
  new Set([...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')));

describe('Work Months sources and disclaimer', () => {
  it('SOURCE_LIST is the 18 sources the app ships', () => {
    assert.ok(SOURCE_LIST.length >= 18, `only ${SOURCE_LIST.length} sources`);
    for (const s of SOURCE_LIST) assert.match(s.url, /^https:\/\/(www|secure|choosework)\.ssa\.gov\//, s.url);
  });

  const theirs = appFile('lonexa-work-months', 'origin/main', 'src/domain/rules.ts');
  it('the vendored rules.ts matches the app', { skip: theirs === null && 'lonexa-work-months not next to this repo' }, () => {
    assert.equal(read('scripts/work-months/rules.ts'), theirs,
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

/**
 * A file as committed in a sibling app repository, or null when that repository
 * (or ref) is not on this machine. Read from git rather than the working tree so
 * whichever branch is checked out there does not matter.
 */
function appFile(repo, ref, path) {
  const dir = fileURLToPath(new URL(`../${repo}`, ROOT));
  if (!existsSync(dir)) return null;
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

/** Trainee Hours' not-affiliated line: the last paragraph of its store/listing.md full description. */
const TH_DISCLAIMER =
  "Trainee Hours is not affiliated with, endorsed by or sponsored by the Behavior Analyst Certification Board (BACB). BCBA and BACB are the BACB's marks, used here only to say which requirements the app checks.";

/** The BACB's short link to the 2022 individual monthly form is a 404 (2027-01-02): pages link the PDF's own address instead. */
const MOVED = {
  'https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2022':
    'https://www.bacb.com/wp-content/uploads/2022/01/BACB-Monthly-Fieldwork-Verification-Form-Individual_240201-a.pdf',
};

const OTHER_APPS = [
  {
    app: 'ThriftWorth',
    repo: 'lonexa-thriftworth',
    ref: 'origin/release/1.1.0-production',
    vendored: ['sources', 'guide', 'rules', 'money'].map((f) => [`scripts/thriftworth/${f}.ts`, `src/domain/${f}.ts`]),
    disclaimer: TW_DISCLAIMER,
    urls: TW_SOURCE_LIST.map((s) => s.url),
    urlPattern: /^https:\/\/(www\.irs\.gov|satruck\.org)\//,
    pages: ['thriftworth/index.html'],
  },
  {
    app: 'Daycare Dollars',
    repo: 'lonexa-daycare-dollars',
    ref: 'origin/main',
    vendored: [['scripts/daycare-dollars/rules.ts', 'src/domain/rules.ts']],
    disclaimer: DD_DISCLAIMER,
    urls: DD_SOURCE_LIST.map((s) => s.url),
    urlPattern: /^https:\/\/www\.(irs|govinfo)\.gov\//,
    pages: ['daycare-dollars/terms/index.html'],
  },
  {
    app: 'Trainee Hours',
    repo: 'lonexa-trainee-hours',
    ref: 'origin/main',
    vendored: [['scripts/trainee-hours/rules.ts', 'src/domain/rules.ts'], ['scripts/trainee-hours/engine.ts', 'src/domain/engine.ts']],
    disclaimer: TH_DISCLAIMER,
    listingHas: TH_DISCLAIMER,
    urls: Object.values(TH_SOURCES).map((u) => MOVED[u] ?? u),
    urlPattern: /^https:\/\/www\.bacb\.com\//,
    pages: ['trainee-hours/index.html', 'trainee-hours/bacb-2027-fieldwork-rules/index.html', 'trainee-hours/fieldwork-log/index.html', 'trainee-hours/supervision-percentage-calculator/index.html'],
  },
  {
    app: 'Nanny Payday',
    repo: 'lonexa-nanny-payday',
    ref: 'origin/main',
    vendored: ['rules', 'numbers', 'pay', 'tax', 'estimate'].map((f) => [`scripts/nanny-payday/${f}.ts`, `src/domain/${f}.ts`]),
    disclaimer: NP_DISCLAIMER,
    urls: NP_SOURCE_LIST.map((s) => s.url),
    urlPattern: /^https:\/\/www\.(irs|dol)\.gov\//,
    pages: ['nanny-payday/index.html', 'nanny-payday/privacy/index.html', 'nanny-payday/terms/index.html'],
  },
];

for (const a of OTHER_APPS) {
  describe(`${a.app} sources and disclaimer`, () => {
    it('has a disclaimer and at least one source, all on the expected sites', () => {
      assert.ok(a.disclaimer.length > 40);
      assert.ok(a.urls.length >= 5, `only ${a.urls.length} sources`);
      for (const u of a.urls) assert.match(u, a.urlPattern, u);
    });

    for (const [here, there] of a.vendored) {
      const theirs = appFile(a.repo, a.ref, there);
      it(`${here} matches ${a.repo} ${a.ref}:${there}`, { skip: theirs === null && `${a.repo} (${a.ref}) not next to this repo` }, () => {
        assert.equal(read(here), theirs, `${here} differs from the app: copy it over and update the pages`);
      });
    }

    if (a.listingHas) {
      const listing = appFile(a.repo, a.ref, 'store/listing.md');
      it('the disclaimer is word for word in the app\'s store listing', { skip: listing === null && `${a.repo} not next to this repo` }, () => {
        assert.ok(listing.includes(a.listingHas), `${a.repo} store/listing.md no longer says this; update TH_DISCLAIMER and the pages`);
      });
    }

    for (const page of a.pages) {
      describe(page, () => {
        const html = read(page);

        it('links every source URL', () => {
          const links = hrefs(html);
          const missing = a.urls.filter((u) => !links.has(u));
          assert.deepEqual(missing, [], `${page} is missing ${missing.length} source link(s)`);
        });

        it('shows the disclaimer word for word, near the top', () => {
          const text = visibleText(html.slice(html.indexOf('<body')));
          const at = text.indexOf(a.disclaimer);
          assert.ok(at >= 0, `${page} does not show the app's disclaimer text`);
          assert.ok(at < text.length / 4, `${page}: the disclaimer is not near the top`);
        });

        it('has a Sources heading', () => {
          assert.match(html, /<h2[^>]*>Sources<\/h2>|id="sources"/);
        });
      });
    }
  });
}

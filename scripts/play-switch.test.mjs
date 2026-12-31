/**
 * The Play switch, in both states, the way it is really used: change the one
 * `play:` word in build.mjs, run the build, and read the pages it leaves.
 *
 *   node --test scripts/play-switch.test.mjs
 *
 * Each build runs in a temporary copy of the site, so nothing here is touched.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LISTINGS, SWITCHED, applyToHome, campaign, checkState, playListing, storeUrl } from './play-switch.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SLUGS = Object.keys(SWITCHED);
/** Pages that stay out of search until their app is live. Work Months' pages were public first. */
const HIDDEN_UNTIL_LIVE = ['rabbitry-calendar', 'tallyvend', 'vest-ledger', 'repair-count', 'nanny-payday'];
const temps = [];
after(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** A copy of the site with these apps set as given. */
function copySite(states) {
  const dir = mkdtempSync(join(tmpdir(), 'lonexa-site-'));
  temps.push(dir);
  const linked = new Set(['.git', 'node_modules', 'assets', 'demos']);
  cpSync(ROOT, dir, { recursive: true, filter: (src) => !linked.has(relative(ROOT, src)) });
  for (const d of ['assets', 'demos']) symlinkSync(join(ROOT, d), join(dir, d));
  setStates(dir, states);
  return dir;
}

function setStates(dir, states) {
  let src = readFileSync(join(dir, 'build.mjs'), 'utf8');
  for (const [slug, state] of Object.entries(states)) {
    const re = new RegExp(`(slug: '${slug}',\\n\\s*play: )'(?:live|not live)'`);
    assert.match(src, re, `${slug} has no play setting in build.mjs`);
    src = src.replace(re, `$1'${state}'`);
  }
  writeFileSync(join(dir, 'build.mjs'), src);
}

const build = (dir) => execFileSync(process.execPath, ['build.mjs'], { cwd: dir, encoding: 'utf8' });
const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const all = (state) => Object.fromEntries(SLUGS.map((s) => [s, state]));

function assertState(dir, slug, live) {
  const { pkg, pages, openPages = [] } = SWITCHED[slug];
  const home = read(dir, 'index.html');
  const sitemap = read(dir, 'sitemap.xml');
  assert.equal(home.includes(`<h3><a href="/${slug}/">`), live, `${slug}: homepage card`);
  assert.equal(home.includes(`href="/${slug}/"`), live, `${slug}: homepage link`);

  // Free pages that are public first: always in search, silent about the app until it is live.
  for (const page of openPages) {
    const html = read(dir, `${page}index.html`);
    const name = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    const hrefs = [...html.matchAll(/href="(https:\/\/play\.google\.com[^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs, live ? [`${storeUrl(pkg)}${playListing(page)}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${page.replace(/\/$/, '').replaceAll('/', '-')}`] : [], `${page}: Play button`);
    assert.equal(html.includes(`href="/${slug}/"`), live, `${page}: link to the app's page`);
    assert.equal(html.includes(name), live, `${page}: names the app`);
    assert.doesNotMatch(html, /noindex|coming soon/i, page);
    assert.ok(sitemap.includes(`<loc>https://lonexa.ai/${page}</loc>`), `${page}: sitemap`);
  }

  for (const page of pages) {
    const html = read(dir, `${page}index.html`);
    const hrefs = [...html.matchAll(/<a class="cta" href="(https:\/\/play\.google\.com[^"]*)"/g)].map((m) => m[1]);
    if (live) {
      const want = `${storeUrl(pkg)}${playListing(page)}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${campaign(page)}`;
      assert.deepEqual(hrefs, page === `${slug}/` ? [want, want] : [want], `${page}: Play buttons`);
      assert.doesNotMatch(html, /coming soon/i, page);
    } else {
      // Not even in a comment or the structured data.
      assert.ok(!html.includes('play.google.com'), `${page}: has a Play link`);
      assert.match(html, /coming soon to Google Play/i, page);
    }
    const listed = live || !HIDDEN_UNTIL_LIVE.includes(slug);
    assert.equal(/<meta name="robots" content="noindex">/.test(html), !listed, `${page}: noindex`);
    assert.equal(sitemap.includes(`<loc>https://lonexa.ai/${page}</loc>`), listed, `${page}: sitemap`);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(json);
      if (data['@type'] === 'SoftwareApplication') assert.equal(data.installUrl, live ? storeUrl(pkg) : undefined, `${page}: installUrl`);
    }
  }
}

describe('the Play switch', () => {
  it('not live: no Play link, homepage card or sitemap entry', () => {
    const dir = copySite(all('not live'));
    build(dir);
    for (const slug of SLUGS) assertState(dir, slug, false);
  });

  it('live: buttons, card, indexing and sitemap entry appear together, with no broken links', () => {
    const dir = copySite(all('live'));
    build(dir);
    for (const slug of SLUGS) assertState(dir, slug, true);
    const links = spawnSync(process.execPath, ['scripts/check-links.mjs'], { cwd: dir, encoding: 'utf8' });
    assert.equal(links.status, 0, links.stderr);
  });

  it('one app can go live alone, and switching back restores every page', () => {
    const dir = copySite(all('not live'));
    build(dir);
    const files = ['index.html', 'sitemap.xml', ...SLUGS.flatMap((s) => [...SWITCHED[s].pages, ...(SWITCHED[s].openPages ?? [])].map((p) => `${p}index.html`))];
    const before = files.map((f) => read(dir, f));
    for (const slug of SLUGS) {
      setStates(dir, { [slug]: 'live' });
      build(dir);
      for (const s of SLUGS) assertState(dir, s, s === slug);
      setStates(dir, { [slug]: 'not live' });
      build(dir);
      assert.deepEqual(files.map((f) => read(dir, f)), before, `${slug}: not restored`);
    }
  });

  it('the committed pages match the settings in build.mjs', () => {
    const src = readFileSync(join(ROOT, 'build.mjs'), 'utf8');
    for (const slug of SLUGS) {
      const state = src.match(new RegExp(`slug: '${slug}',\\n\\s*play: '([^']*)'`))?.[1];
      assert.ok(state, `${slug} has no play setting in build.mjs`);
      assertState(ROOT, slug, state === 'live');
    }
  });

  it('while an app is hidden, no other page links to it', () => {
    const dir = copySite(all('not live'));
    build(dir);
    for (const slug of HIDDEN_UNTIL_LIVE) {
      for (const f of ['index.html', 'legal/index.html', `${slug}/privacy/index.html`, `${slug}/terms/index.html`, ...(SWITCHED[slug].openPages ?? []).map((p) => `${p}index.html`)]) {
        assert.ok(!read(dir, f).includes(`href="/${slug}/"`), `${f} links to /${slug}/`);
      }
    }
  });

  it('a misspelled setting stops the build', () => {
    assert.throws(() => checkState({ slug: 'tallyvend', play: 'Live' }), /use 'live' or 'not live'/);
    assert.throws(() => checkState({ slug: 'booth-log', play: 'live' }), /no entry/);
    assert.throws(() => applyToHome('<html></html>', []), /play:cards/);
    checkState({ slug: 'booth-log' });
  });
});

describe('the Rabbitry Calendar and Tallyvend pages', () => {
  for (const slug of ['rabbitry-calendar', 'tallyvend']) {
    it(`${slug}: the questions on the page are the ones in its structured data`, () => {
      const html = readFileSync(join(ROOT, slug, 'index.html'), 'utf8');
      const text = (s) =>
        s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      const faq = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'FAQPage');
      const shown = [...html.slice(html.indexOf('id="faq"')).matchAll(/<h3>([\s\S]*?)<\/h3><\/div>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.deepEqual(shown, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
    });

    it(`${slug}: shows the disclaimer in its Play listing, and its sources`, () => {
      const html = readFileSync(join(ROOT, slug, 'index.html'), 'utf8');
      const listing = join(ROOT, `../lonexa-${slug}/store/listing.md`);
      const line = slug === 'tallyvend'
        ? 'it is not tax or accounting advice. Your accountant decides how these figures go on a return.'
        : 'It is not veterinary advice and never tells you whether a doe is pregnant.';
      assert.ok(html.includes(line));
      if (!existsSync(listing)) return;
      const md = readFileSync(listing, 'utf8');
      assert.ok(md.includes(line), 'the listing no longer says this');
      for (const [url] of md.split('## Screenshot order')[0].matchAll(/https:\/\/\S+/g)) assert.ok(html.includes(`href="${url}"`), url);
    });
  }
});

it('a page in LISTINGS opens its own version of the store page, and only those pages do', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  for (const [dir, name] of Object.entries(LISTINGS)) {
    assert.match(name, /^[a-z0-9._~-]+$/, `${dir}: Google Play doesn't take "${name}"`);
    const html = readFileSync(`${root}${dir}index.html`, 'utf8');
    const ours = [...html.matchAll(/href="https:\/\/play\.google\.com\/store\/apps\/details\?id=ai\.lonexa\.[^"]*"/g)];
    assert.ok(ours.length > 0, `${dir}: no Play link`);
    for (const [href] of ours) assert.ok(href.includes(`&amp;listing=${name}&amp;referrer=`), `${dir}: ${href}`);
  }
  assert.equal(playListing('booth-log/'), '');
});

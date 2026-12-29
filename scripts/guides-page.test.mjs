/**
 * /guides/ and how the rest of the site is reached from it.
 *
 *   node --test scripts/guides-page.test.mjs
 *
 * Every page in the sitemap must be found by following links: at least two pages
 * link to it, and it is no more than three clicks from the homepage. Each page also
 * needs its own title, description and canonical address.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { TOPICS } from '../data/guides.mjs';
import { notListed, renderGuides } from './guides-page.mjs';
import { withGuidesLink, withoutFooter } from './site-footer.mjs';
import { contentDates, localDate } from './sitemap-dates.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const LOCS = [...readFileSync(`${ROOT}sitemap.xml`, 'utf8').matchAll(/<loc>https:\/\/lonexa\.ai([^<]+)<\/loc>/g)].map((m) => m[1]);
const PAGES = Object.fromEntries(LOCS.map((p) => [p, readFileSync(`${ROOT}${p.slice(1)}index.html`, 'utf8')]));
const linksOf = (html) => new Set([...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<a\s[^>]*?href="(\/[^"#?]*)/g)].map((m) => m[1]));
const LINKS = Object.fromEntries(LOCS.map((p) => [p, linksOf(PAGES[p])]));
const temps = [];
after(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('/guides/', () => {
  const page = PAGES['/guides/'];

  it('is in the sitemap, and the homepage and every page footer link to it', () => {
    assert.ok(page);
    for (const p of LOCS) assert.match(PAGES[p], /<footer>[\s\S]*href="\/guides\/"[\s\S]*<\/footer>/, p);
    assert.match(PAGES['/'].replace(/<footer>[\s\S]*<\/footer>/, ''), /href="\/guides\/"/);
  });

  it('lists only pages that search engines may index, each once, with a description', () => {
    const items = [...page.matchAll(/<li><a href="(\/[^"]+)">([^<]+)<\/a><br>([^<]+)<\/li>/g)];
    assert.ok(items.length > 60);
    assert.equal(new Set(items.map((m) => m[1])).size, items.length);
    for (const [, path] of items) {
      assert.ok(LOCS.includes(path), `${path} is not in the sitemap`);
      assert.doesNotMatch(path, /\/(privacy|terms|delete)\/|^\/demos\//);
    }
  });

  it('leaves out an app that is not on Google Play, and a page that does not exist yet', () => {
    const live = renderGuides({ hidden: new Set(), exists: () => true });
    assert.deepEqual(live.missing, []);
    for (const t of TOPICS) assert.ok(live.html.includes(`<h2 id="${t.id}">`), t.id);
    const hidden = renderGuides({ hidden: new Set(['tallyvend']), exists: (p) => p !== '/maker-cost/pricing-worksheet/' });
    assert.doesNotMatch(hidden.html, /tallyvend|pricing-worksheet/);
    assert.deepEqual(hidden.missing, ['/maker-cost/pricing-worksheet/']);
  });

  it('notices a guide nobody added', () => {
    assert.deepEqual(notListed(['/', '/booth-log/', '/booth-log/privacy/', '/tubkeeper/dose/x/', '/booth-log/new-guide/']), ['/booth-log/new-guide/']);
  });
});

describe('every page in the sitemap', () => {
  it('has links from at least two other pages', () => {
    const few = LOCS.filter((p) => p !== '/' && LOCS.filter((q) => q !== p && LINKS[q].has(p)).length < 2);
    assert.deepEqual(few, []);
  });

  it('is at most three clicks from the homepage', () => {
    const depth = { '/': 0 };
    for (const queue = ['/']; queue.length; ) {
      const p = queue.shift();
      for (const q of LINKS[p]) if (PAGES[q] && !(q in depth)) { depth[q] = depth[p] + 1; queue.push(q); }
    }
    assert.deepEqual(LOCS.filter((p) => !(depth[p] <= 3)), []);
  });

  it('has its own title and description, and is its own canonical address', () => {
    const seen = new Map();
    for (const p of LOCS) {
      assert.ok(PAGES[p].includes(`<link rel="canonical" href="https://lonexa.ai${p}">`), `${p}: canonical`);
      for (const re of [/<title>([^<]+)<\/title>/, /<meta name="description" content="([^"]+)"/]) {
        const text = PAGES[p].match(re)?.[1];
        assert.ok(text, `${p}: ${re}`);
        assert.ok(!seen.has(text), `${p} and ${seen.get(text)} share "${text}"`);
        seen.set(text, p);
      }
    }
  });

  it('each app page links its own guides, or the hub that lists them', () => {
    const hubs = ['/thriftworth/value/'];
    for (const app of new Set(TOPICS.map((t) => t.app))) {
      if (!LINKS[`/${app}/`]) continue;
      const own = LOCS.filter((p) => p.startsWith(`/${app}/`) && p !== `/${app}/` && !/\/(privacy|terms)\/$/.test(p));
      const missing = own.filter((p) => !LINKS[`/${app}/`].has(p) && !hubs.some((h) => p.startsWith(h) && LINKS[`/${app}/`].has(h)));
      assert.deepEqual(missing, [], app);
    }
  });
});

describe('the footer link and the sitemap dates', () => {
  it('adds the link once, in both footer layouts', () => {
    for (const f of ['<footer>\n    <span>c</span>\n    <span>\n      <a href="/a/">A</a>\n    </span>\n  </footer>', '<footer><span>c</span><span><a href="/">x</a></span></footer>']) {
      const once = withGuidesLink(f);
      assert.equal(once.split('href="/guides/"').length, 2);
      assert.equal(withGuidesLink(once), once);
      assert.equal(withoutFooter(once), withoutFooter(f));
    }
  });

  it('a footer change keeps the date of the last real change', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lonexa-dates-'));
    temps.push(dir);
    const git = (date, ...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore', env: { ...process.env, GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } });
    const commit = (date) => { git(date, 'add', '.'); git(date, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-m', 'x'); };
    const write = (text) => writeFileSync(join(dir, 'a/index.html'), text);
    git('2026-01-01T12:00:00Z', 'init');
    mkdirSync(join(dir, 'a'));
    write('one<footer>1</footer>'); commit('2026-01-02T12:00:00Z');
    write('two<footer>1</footer>'); commit('2026-01-03T12:00:00Z');
    write('two<footer>2</footer>'); commit('2026-01-04T12:00:00Z');
    assert.deepEqual(contentDates(dir, ['a/index.html']), { 'a/index.html': '2026-01-03' });
    write('two<footer>3</footer>');
    assert.deepEqual(contentDates(dir, ['a/index.html']), { 'a/index.html': '2026-01-03' });
    write('three<footer>3</footer>');
    assert.deepEqual(contentDates(dir, ['a/index.html']), { 'a/index.html': localDate() });
  });

  it('a page two branches edited is not taken for uncommitted after the merge', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lonexa-dates-'));
    temps.push(dir);
    const git = (date, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, stdio: 'ignore', env: { ...process.env, GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } });
    const save = (date, top, end) => { writeFileSync(join(dir, 'a/index.html'), `${top}\n1\n2\n3\n4\n5\n${end}\n`); git(date, 'add', '.'); git(date, 'commit', '-m', 'x'); };
    git('2026-01-01T12:00:00Z', 'init', '-b', 'main');
    mkdirSync(join(dir, 'a'));
    save('2026-01-02T12:00:00Z', 'top', 'end');
    git('2026-01-02T12:00:00Z', 'checkout', '-b', 'side');
    save('2026-01-03T12:00:00Z', 'new top', 'end');
    git('2026-01-03T12:00:00Z', 'checkout', 'main');
    save('2026-01-04T12:00:00Z', 'top', 'new end');
    git('2026-01-05T12:00:00Z', 'merge', '--no-edit', 'side');
    assert.deepEqual(contentDates(dir, ['a/index.html']), { 'a/index.html': '2026-01-04' });
  });

  it('dates are this computer’s day, not UTC’s', () => {
    assert.equal(localDate(new Date(2026, 11, 28, 22, 30)), '2026-12-28');
  });
});

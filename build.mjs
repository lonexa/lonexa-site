/**
 * Builds privacy.html and terms.html from the markdown in content/.
 *
 * Why a script rather than hand-written HTML: the source documents each end
 * with an HTML comment block marked "MAINTAINER NOTE - not published". Hand
 * conversion is exactly the kind of job where that survives into page source.
 * Stripping comments is step one here and the build asserts afterwards that
 * nothing resembling a maintainer note made it through.
 *
 * The source of truth for these documents is the app repository at
 * docs/legal/. Re-copy them into content/ and re-run `node build.mjs` when
 * they change. The build also strips the notes out of the copies in content/,
 * because this repository is public; commit only after running it.
 *
 *   node build.mjs
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { EMBEDS } from './data/embeds.mjs';
import { nameOf, renderCatalog, renderEmbed, withEmbedBox } from './scripts/embeds.mjs';
import { notListed, renderGuides } from './scripts/guides-page.mjs';
import { renderLlms } from './scripts/llms.mjs';
import { SWITCHED, applyToHome, applyToPage, checkState, playListing, playReferrer } from './scripts/play-switch.mjs';
import { withGuidesLink } from './scripts/site-footer.mjs';
import { contentDates } from './scripts/sitemap-dates.mjs';

/**
 * Each document is emitted as `<dir>/index.html` so it serves at a clean
 * `/privacy/` rather than `/privacy.html`. These URLs are hardcoded into the
 * app (`compliance/copy.ts`) and go on the Play listing, so they need to
 * resolve without depending on the host's extension-stripping behaviour.
 */
/**
 * Every published document is namespaced under its app.
 *
 * `lonexa.ai/steady-increment/privacy/`, not `lonexa.ai/privacy/`. Lonexa will
 * host more than one app, and each needs its own privacy policy, terms and
 * deletion page - a second app arriving later would otherwise have nowhere to
 * put them without moving these, and moving a privacy-policy URL that a store
 * listing already points at is the kind of change nobody wants to make twice.
 *
 * Done before anything was submitted to Play, which is the only free moment.
 * The Play listing, the app's own `compliance/copy.ts` and the Supabase account
 * settings all reference these URLs; changing them after submission means a
 * listing update and a store review.
 *
 * **The old top-level paths still resolve** - see `REDIRECTS` below. That is not
 * politeness: build `9cdf9812` has the old URLs compiled into its bundle and is
 * on a phone, so `/privacy/` has to keep working until an update replaces it.
 */
/**
 * Every app Lonexa publishes, and the documents each one needs.
 *
 * This used to be `const APP = 'steady-increment'`, which is why a second app
 * had nowhere to put its legal pages and its Play listing pointed at a URL that
 * returned 404. Content moved to `content/<slug>/` in the same change.
 *
 * **`delete` is not automatic, and must not be.** Google Play requires a
 * publicly reachable account-deletion URL for any app that lets somebody create
 * an account, reachable *without* installing it — a reviewer, or somebody who
 * already uninstalled, has to get there. An app with no account has nothing to
 * delete on a server and no such page; publishing one anyway would describe a
 * deletion process that does not exist, which is worse than not having the
 * page. So it is listed per app, by someone who knows whether that app has
 * accounts.
 *
 * **`storeName` is the app's Google Play title**, set only when that title no
 * longer contains `name` (what the installed app calls itself). The homepage card
 * and the app's page lead with it; scripts/store-names.test.mjs checks they do.
 *
 * **`play` is the Google Play switch.** Set it to 'live' once the app's store
 * page is public, then run the build: its Play buttons, homepage card, search
 * indexing and sitemap entry all appear together. See scripts/play-switch.mjs.
 */
const APPS = [
  {
    slug: 'steady-increment',
    name: 'Steady Increment',
    docs: ['privacy', 'terms', 'delete'],
  },
  {
    // Local profile: no account, no sign-in, no server. Nothing to delete
    // anywhere but the phone, so no /delete/ page.
    slug: 'booth-log',
    name: 'Booth Log',
    storeName: 'Craft Vendor Sales Tracker',
    docs: ['privacy', 'terms'],
  },
  {
    // The one app here that is NOT local-first, and the reason it needs all
    // three: matches are simulated on a server because a game between two
    // people's teams cannot be decided by either person's phone. So an account
    // is required rather than optional, and there is a real server-side record
    // to delete.
    //
    // The slug is one word because the app is - `ai.lonexa.micromajors`, and
    // the Expo slug `micromajors`. `steady-increment` and `booth-log` are
    // hyphenated because those names are two words, not because of a rule.
    slug: 'micromajors',
    name: 'MicroMajors',
    docs: ['privacy', 'terms', 'delete'],
  },
  {
    // Local profile, like Booth Log: no account and no server, so no /delete/.
    slug: 'thriftworth',
    name: 'ThriftWorth',
    storeName: 'Donation Value Guide & Tracker',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'tubkeeper',
    name: 'Tubkeeper',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'cut-chaser',
    name: 'Cut Chaser',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'trainee-hours',
    name: 'Trainee Hours',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'maker-cost',
    name: 'Maker Cost',
    storeName: 'Craft Cost Pricing Calculator',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'work-months',
    play: 'live',
    name: 'Work Months',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'rabbitry-calendar',
    play: 'live',
    name: 'Rabbitry Calendar',
    storeName: 'Rabbit Breeding & Pedigree',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'daycare-dollars',
    name: 'Daycare Dollars',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'tallyvend',
    play: 'live',
    name: 'Tallyvend',
    storeName: 'Vending Machine Profit Tracker',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/. /sources/ is the
    // full list of official pages its Play description links to.
    slug: 'repair-count',
    play: 'live',
    name: 'Repair Count',
    storeName: 'Lemon Law & Car Repair Tracker',
    docs: ['privacy', 'terms', 'sources'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'vest-ledger',
    play: 'live',
    name: 'Vest Ledger',
    storeName: 'ESPP, RSU Tax Basis Calculator',
    docs: ['privacy', 'terms'],
  },
  {
    // A single-player game: no account, no server, nothing to delete.
    slug: 'brinewake',
    name: 'Brinewake',
    docs: ['privacy', 'terms'],
  },
  {
    // A single-player game: no account, no server, nothing to delete.
    slug: 'rimehold',
    name: 'Rimehold',
    docs: ['privacy', 'terms'],
  },
  {
    // Another single-player game: no account, no server, nothing to delete.
    slug: 'glasshide',
    name: 'Glasshide',
    docs: ['privacy', 'terms'],
  },
  {
    // A game like the last one: one save on the phone, nothing on a server.
    slug: 'packmole',
    name: 'Packmole',
    docs: ['privacy', 'terms'],
  },
  {
    // A game with one save on the phone and nothing on a server.
    slug: 'late-bloomers',
    name: 'Late Bloomers',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'hanging-weight',
    name: 'Hanging Weight',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile: no account and no server, so no /delete/.
    slug: 'nanny-payday',
    play: 'not live',
    name: 'Nanny Payday',
    docs: ['privacy', 'terms'],
  },
  {
    // Local profile for children and families: no account, no server, nothing to delete.
    slug: 'lives-aloud',
    name: 'Lives Aloud',
    docs: ['privacy', 'terms'],
  },
  {
    // The app for discoverlexkids.com. Its own pages are here because Google Play needs to
    // open them from any country, and that website only serves visitors in the US.
    slug: 'lexkids',
    name: 'LexKids',
    docs: ['privacy', 'terms'],
  },
];

/** What each document is called, and where it comes from. */
const DOCS = {
  privacy: { md: 'privacy-policy.md', dir: 'privacy', slug: 'Privacy Policy' },
  terms: { md: 'terms-of-service.md', dir: 'terms', slug: 'Terms of Service' },
  delete: { md: 'account-deletion.md', dir: 'delete', slug: 'Delete your account' },
  sources: { md: 'sources.md', dir: 'sources', slug: 'Official sources' },
};

const PAGES = APPS.flatMap((app) =>
  app.docs.map((key) => {
    const doc = DOCS[key];
    if (!doc) throw new Error(`${app.slug}: unknown document "${key}"`);
    return {
      app,
      md: `content/${app.slug}/${doc.md}`,
      dir: `${app.slug}/${doc.dir}`,
      slug: doc.slug,
    };
  }),
);

/**
 * Stubs kept at the old top-level paths.
 *
 * A build already installed on a phone links to `/privacy/` and `/terms/`, and
 * a 404 behind a "Privacy policy" row reads as a broken app rather than a moved
 * page. GitHub Pages serves static files with no server-side redirect, so these
 * are meta-refresh pages that also carry `rel=canonical` at the new URL, which
 * is what tells a search engine the move was deliberate.
 *
 * Safe to delete once no shipped build points at them - which means after the
 * Play listing is live on the new URLs and both phones have taken an update.
 */
const REDIRECTS = [
  { from: 'privacy', to: '/steady-increment/privacy/' },
  { from: 'terms',   to: '/steady-increment/terms/' },
  { from: 'delete',  to: '/steady-increment/delete/' },
];

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Inline markup, applied to already-escaped text. */
function inline(appSlug, s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, href) => {
      // Cross-document links in the markdown point at sibling .md files.
      const to = href
        .replace(/^\.\/privacy-policy\.md$/, `/${appSlug}/privacy/`)
        .replace(/^\.\/terms-of-service\.md$/, `/${appSlug}/terms/`)
        .replace(/^\.\/account-deletion\.md$/, `/${appSlug}/delete/`);
      return `<a href="${to}">${text}</a>`;
    });
}

function renderTable(appSlug, lines) {
  const cells = (row) =>
    row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = cells(lines[0]);
  const body = lines.slice(2).map(cells);
  const th = head.map((c) => `<th>${inline(appSlug, esc(c))}</th>`).join('');
  const tr = body
    .map((r) => `<tr>${r.map((c) => `<td>${inline(appSlug, esc(c))}</td>`).join('')}</tr>`)
    .join('\n');
  return `<div class="table-wrap"><table>\n<thead><tr>${th}</tr></thead>\n<tbody>\n${tr}\n</tbody>\n</table></div>`;
}

function stripComments(md) {
  return md.replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '\n');
}

function toHtml(md, appSlug) {
  // 1. Strip HTML comments. This is the whole reason the build exists.
  const clean = stripComments(md);

  const blocks = clean.split(/\n{2,}/);
  const out = [];
  let title = '';

  for (const raw of blocks) {
    const block = raw.replace(/\s+$/, '');
    if (!block.trim()) continue;

    const lines = block.split('\n');

    if (/^# /.test(lines[0])) {
      title = lines[0].replace(/^# /, '').trim();
      continue; // rendered by the page shell, not inline
    }
    if (/^## /.test(lines[0])) {
      out.push(`<h2>${inline(appSlug, esc(lines[0].replace(/^## /, '')))}</h2>`);
      continue;
    }
    if (/^### /.test(lines[0])) {
      out.push(`<h3>${inline(appSlug, esc(lines[0].replace(/^### /, '')))}</h3>`);
      continue;
    }
    if (/^---+$/.test(block.trim())) {
      out.push('<hr>');
      continue;
    }
    if (lines[0].trim().startsWith('|') && lines.length > 2) {
      out.push(renderTable(appSlug, lines));
      continue;
    }
    if (/^[-*] /.test(lines[0].trim())) {
      // List items may wrap onto continuation lines.
      const items = [];
      for (const line of lines) {
        if (/^[-*] /.test(line.trim())) items.push(line.trim().replace(/^[-*] /, ''));
        else if (items.length) items[items.length - 1] += ' ' + line.trim();
      }
      out.push(
        `<ul>\n${items.map((i) => `<li>${inline(appSlug, esc(i))}</li>`).join('\n')}\n</ul>`,
      );
      continue;
    }

    const text = inline(appSlug, esc(lines.join(' ').replace(/\s+/g, ' ')));
    const cls = /^<strong>Last updated/.test(text) ? ' class="updated"' : '';
    out.push(`<p${cls}>${text}</p>`);
  }

  return { title, body: out.join('\n\n') };
}

function shell({ title, body, slug, dir, app }) {
  // Only the documents this app actually publishes. A nav link to a
  // /delete/ page an app does not have is a 404 in the footer of its own
  // privacy policy, which is exactly where a Play reviewer looks.
  const nav = app.docs
    .map((key) => {
      const label =
        key === 'privacy' ? 'Privacy' : key === 'terms' ? 'Terms' : key === 'sources' ? 'Sources' : 'Delete account';
      return `      <a href="/${app.slug}/${DOCS[key].dir}/">${label}</a>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Lonexa LLC</title>
<meta name="description" content="${esc(slug)} for ${esc(app.name)}, published by Lonexa LLC.">
<link rel="canonical" href="https://lonexa.ai/${dir}/">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
${nav}
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="/">&larr; Lonexa</a>
    <h1>${esc(title)}</h1>

${body}

  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. A Kentucky limited liability company.</span>
    <span><a href="/">lonexa.ai</a></span>
  </footer>
</div>

</body>
</html>
`;
}

let failed = false;

for (const page of PAGES) {
  const mdUrl = new URL(page.md, import.meta.url);
  // Normalise line endings: a Windows checkout (core.autocrlf) hands us CRLF,
  // and the block parser splits on blank lines written as \n\n.
  let md = readFileSync(mdUrl, 'utf8').replace(/\r\n/g, '\n');

  // 0. This repo is public, so the copies in content/ must not keep the
  //    maintainer notes either — they stay in the app repo's docs/legal/.
  //    Strip them from the copy in place; the rendered output is unchanged
  //    because toHtml() drops comments anyway.
  const source = stripComments(md);
  if (source !== md) {
    writeFileSync(mdUrl, source);
    console.log(`stripped maintainer notes from ${page.md}`);
    md = source;
  }

  const { title, body } = toHtml(md, page.app.slug);
  const html = shell({ title, body, slug: page.slug, dir: page.dir, app: page.app });
  const out = `${page.dir}/index.html`;

  // 2. Assert nothing private leaked. Cheap, and the failure mode it guards
  //    against is publishing an internal note to a public website.
  for (const needle of ['MAINTAINER', 'not published', '<!--', 'steadyincrement.app']) {
    if (html.includes(needle)) {
      console.error(`FAIL ${out}: found ${JSON.stringify(needle)} in output`);
      failed = true;
    }
  }

  mkdirSync(new URL(`${page.dir}/`, import.meta.url), { recursive: true });
  writeFileSync(new URL(out, import.meta.url), html);
  console.log(`built ${out.padEnd(20)} ${String(html.length).padStart(6)} bytes  "${title}"`);
}

/**
 * The redirect stubs, written after the real pages.
 *
 * Meta refresh plus a JS replace: the meta tag works with scripting disabled,
 * and `location.replace` does not add the stub to the browser's back stack, so
 * Back from the policy goes where the reader came from rather than bouncing
 * them through the redirect again.
 *
 * `rel=canonical` at the destination is what tells a search engine this is a
 * move rather than duplicate content.
 */
for (const redirect of REDIRECTS) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved</title>
<meta http-equiv="refresh" content="0; url=${redirect.to}">
<link rel="canonical" href="https://lonexa.ai${redirect.to}">
<meta name="robots" content="noindex">
</head>
<body>
<p>This page has moved to <a href="${redirect.to}">${redirect.to}</a>.</p>
<script>location.replace(${JSON.stringify(redirect.to)});</script>
</body>
</html>
`;
  mkdirSync(new URL(`${redirect.from}/`, import.meta.url), { recursive: true });
  writeFileSync(new URL(`${redirect.from}/index.html`, import.meta.url), html);
  console.log(`redirect ${`/${redirect.from}/`.padEnd(11)} -> ${redirect.to}`);
}

/**
 * /legal/: the company-level "Privacy & terms" page the homepage footer links to.
 *
 * The footer used to link "Privacy" and "Terms" to Steady Increment's documents,
 * from when it was the only app. Lonexa LLC publishes several apps and each has
 * its own documents, so the company footer points here instead: one row per
 * app, generated from APPS so a new app shows up the next time the build runs.
 * The top-level /privacy/ and /terms/ stubs stay as they are for old installed
 * builds (see REDIRECTS).
 */
{
  const LABEL = { privacy: 'Privacy Policy', terms: 'Terms of Service', delete: 'Delete your account', sources: 'Official sources' };
  const rows = [...APPS]
    .sort((a, b) => (a.storeName ?? a.name).localeCompare(b.storeName ?? b.name))
    .map((app) => `      <li><strong>${esc(app.storeName ?? app.name)}</strong>${app.storeName ? ` (${esc(app.name)} on your phone)` : ''}<br>${app.docs.map((key) => `<a href="/${app.slug}/${DOCS[key].dir}/">${LABEL[key]}</a>`).join(' &nbsp;&middot;&nbsp; ')}</li>`)
    .join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy &amp; terms · Lonexa LLC</title>
<meta name="description" content="Privacy policies and terms of service for every app published by Lonexa LLC.">
<link rel="canonical" href="https://lonexa.ai/legal/">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="/">&larr; Lonexa</a>
    <h1>Privacy &amp; terms</h1>
    <p>Each Lonexa app has its own privacy policy and terms of service, because each one handles different data. Pick the app you use.</p>
    <ul>
${rows}
    </ul>
    <p>Questions about any of them: <a href="mailto:support@lonexa.ai">support@lonexa.ai</a>.</p>
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. A Kentucky limited liability company.</span>
    <span><a href="/">lonexa.ai</a></span>
  </footer>
</div>

</body>
</html>
`;
  mkdirSync(new URL('legal/', import.meta.url), { recursive: true });
  writeFileSync(new URL('legal/index.html', import.meta.url), html);
  console.log(`built legal/index.html      ${APPS.length} apps`);
}

/**
 * The Google Play switch: fill the play:* regions on each switched app's pages
 * and the homepage's app cards. Before the sitemap, which reads the result.
 */
{
  const rewrite = (file, change) => {
    const url = new URL(file, import.meta.url);
    const before = readFileSync(url, 'utf8');
    const after = change(before);
    if (after !== before) writeFileSync(url, after);
  };
  for (const app of APPS) {
    checkState(app);
    if (app.play === undefined) continue;
    for (const dir of [...SWITCHED[app.slug].pages, ...(SWITCHED[app.slug].openPages ?? [])]) {
      rewrite(`${dir}index.html`, (html) => applyToPage(html, app, dir));
    }
    console.log(`play ${app.slug.padEnd(20)} ${app.play}`);
  }
  rewrite('index.html', (html) => applyToHome(html, APPS));
}

/**
 * sitemap.xml and robots.txt, written from whatever pages are on disk.
 *
 * These are derived from the files rather than listed by hand, so a new
 * hand-written marketing page shows up in the sitemap the next time anyone
 * runs the build, and a deleted one drops out. The build still never writes
 * a marketing page; it only reads them.
 *
 * Left out on purpose:
 *  - any page carrying <meta name="robots" content="noindex"> (the top-level
 *    redirect stubs at /privacy/, /terms/, /delete/);
 *  - every <app>/delete/ page: it exists for Play's account-deletion rule, not as
 *    something to rank;
 *  - 404.html (not an index.html, so never picked up).
 *
 * <lastmod> is the day the page's own content last changed (scripts/sitemap-dates.mjs):
 * a change to the shared footer alone doesn't count. A page with uncommitted
 * content gets today's date, since that is when it will go live once committed.
 */
const ORIGIN = 'https://lonexa.ai';
const ROOT = fileURLToPath(new URL('./', import.meta.url));
const SKIP_DIRS = new Set(['.git', 'node_modules', 'content', 'assets', 'scripts']);

function findPages(dir = '') {
  const found = [];
  for (const entry of readdirSync(ROOT + dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        found.push(...findPages(`${dir}${entry.name}/`));
      }
    } else if (entry.name === 'index.html') {
      found.push(`${dir}index.html`);
    }
  }
  return found;
}

/**
 * Every Play link to one of our apps (ai.lonexa.*; other companies' apps on the
 * comparison pages are linked plainly) carries an install referrer naming the page it came from,
 * so Play Console's acquisition report can say which page sent an install.
 * The marketing pages are hand-written, so the build cannot add it for you;
 * it fails instead, and prints the exact href to paste in. A page in LISTINGS
 * (scripts/play-switch.mjs) also names its version of the store page.
 */
const PLAY_HREF = /href="(https:\/\/play\.google\.com\/store\/apps\/details\?id=ai\.lonexa\.[^"]*)"/g;

/** /guides/: every free guide and calculator by topic, from data/guides.mjs. */
{
  const hidden = new Set(APPS.filter((app) => app.play === 'not live').map((app) => app.slug));
  const { html, missing } = renderGuides({ hidden, exists: (path) => existsSync(`${ROOT}${path.slice(1)}index.html`) });
  mkdirSync(new URL('guides/', import.meta.url), { recursive: true });
  writeFileSync(new URL('guides/index.html', import.meta.url), html);
  console.log('built guides/index.html');
  for (const path of missing) console.log(`  not on disk yet, left out: ${path}`);
}

/** /embed/: the calculators for other people's websites, and the box on each full page. */
{
  const put = (dir, html) => {
    mkdirSync(ROOT + dir, { recursive: true });
    writeFileSync(`${ROOT}${dir}index.html`, html);
  };
  for (const e of EMBEDS) {
    const file = `${ROOT}${e.page}index.html`;
    const before = readFileSync(file, 'utf8');
    const after = withEmbedBox(before, e);
    if (after !== before) writeFileSync(file, after);
    put(`embed/${nameOf(e)}/`, renderEmbed(e, after));
  }
  put('embed/', renderCatalog());
  console.log(`built embed/ ${EMBEDS.length} calculators`);
}

/** /llms.txt and /llms-full.txt for AI assistants, from the same topics and the pages' own text. */
{
  const hidden = new Set(APPS.filter((app) => app.play === 'not live').map((app) => app.slug));
  const read = (path) => (existsSync(`${ROOT}${path.slice(1)}index.html`) ? readFileSync(`${ROOT}${path.slice(1)}index.html`, 'utf8') : null);
  const { short, full } = renderLlms({ hidden, read });
  writeFileSync(ROOT + 'llms.txt', short);
  writeFileSync(ROOT + 'llms-full.txt', full);
  console.log(`llms.txt ${short.length} bytes, llms-full.txt ${full.length} bytes`);
}

const pages = findPages().sort();

// The shared footer's "All guides" link. Sample pages under demos/ are not part of the site.
for (const file of pages) {
  if (file.startsWith('demos/')) continue;
  const before = readFileSync(ROOT + file, 'utf8');
  const after = withGuidesLink(before);
  if (after !== before) writeFileSync(ROOT + file, after);
}

const dates = contentDates(ROOT, pages); // null without git: omit <lastmod> rather than guess
const urls = [];
for (const file of pages) {
  const html = readFileSync(ROOT + file, 'utf8');
  const dir = file.replace(/index\.html$/, '');

  for (const [, href] of html.matchAll(PLAY_HREF)) {
    const want = href.replace(/&amp;(?:listing|referrer)=.*$/, '') + playListing(dir, href.match(/\?id=([\w.]+)/)?.[1]) + playReferrer(dir);
    if (href !== want) {
      console.error(`FAIL ${file}: Play link without this page's listing or referrer.\n     have href="${href}"\n     want href="${want}"`);
      failed = true;
    }
  }

  if (/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html)) continue;
  if (/(^|\/)delete\/$/.test(dir)) continue;
  urls.push({ loc: `${ORIGIN}/${dir}`, lastmod: dates?.[file] });
}
// Home first; the rest alphabetical, which groups each app's pages together.
urls.sort((a, b) => (a.loc === `${ORIGIN}/` ? -1 : b.loc === `${ORIGIN}/` ? 1 : a.loc.localeCompare(b.loc)));

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((u) => `  <url>\n    <loc>${u.loc}</loc>\n${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''}  </url>`)
  .join('\n')}
</urlset>
`;
writeFileSync(ROOT + 'sitemap.xml', sitemap);
console.log(`sitemap.xml          ${urls.length} URLs`);
for (const path of notListed(urls.map((u) => u.loc.slice(ORIGIN.length)))) console.log(`  not on /guides/ (add it to data/guides.mjs): ${path}`);

// /demos/ holds sample pages (each also noindex); keep crawlers out.
writeFileSync(ROOT + 'robots.txt', `User-agent: *\nAllow: /\nDisallow: /demos/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
console.log('robots.txt');

if (failed) process.exit(1);
console.log('ok — no maintainer notes in output; every Play link tagged');

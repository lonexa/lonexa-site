/**
 * Generates the ThriftWorth donation-value pages:
 *
 *   thriftworth/value/index.html          the index of every item
 *   thriftworth/value/<slug>/index.html   one page per item
 *
 * from data/thriftworth-values.json. Run it, then run build.mjs so the sitemap
 * picks the pages up and the Play-link referrer check runs over them:
 *
 *   node scripts/thriftworth-values.mjs && node build.mjs
 *
 * Why a separate script and not build.mjs: build.mjs stays the
 * legal-page builder. These pages are marketing pages, but 80-odd copies of
 * the same layout is a template job, not a hand-writing job, so they get their
 * own generator. Like build.mjs it only creates and overwrites files; it never
 * deletes. If you drop an item from the data file, delete its folder by hand.
 *
 * **Every number comes from the data file, and every number in the data file
 * was copied from the guide it cites.** Do not add a row you cannot see on the
 * linked page. Do not average, round or "fill in" a guide's figures. If a guide
 * changes, change the row and the `checked` date together.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const DATA = JSON.parse(readFileSync(new URL('data/thriftworth-values.json', ROOT), 'utf8'));
const { sources: SOURCES, groups: GROUPS, items: ITEMS, checked: CHECKED } = DATA;

/** The app's Google Play title: the `storeName` build.mjs gives it (scripts/store-names.test.mjs checks they match). */
const APP = 'Donation Value Guide &amp; Tracker';

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.thriftworth';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

const IRS = {
  p561: 'https://www.irs.gov/publications/p561',
  p526: 'https://www.irs.gov/publications/p526',
  f8283: 'https://www.irs.gov/forms-pubs/about-form-8283',
  ack: 'https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contributions-written-acknowledgments',
};

const SOURCE_ORDER = Object.keys(SOURCES);
const GOODWILL = SOURCE_ORDER.filter((k) => k !== 'sa');

// ---------------------------------------------------------------- helpers

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Apostrophes and dashes the way the hand-written pages set them. */
const typo = (s) => esc(s).replace(/'/g, '&rsquo;');
const plain = (s) => s.replace(/'/g, '’');

const money = (n) => (Number.isInteger(n) ? `$${n.toLocaleString('en-US')}` : `$${n.toFixed(2)}`);
const range = (lo, hi) => (lo === hi ? money(lo) : `${money(lo)}–${money(hi)}`);
const rangeHtml = (lo, hi) => (lo === hi ? money(lo) : `${money(lo)}&ndash;${money(hi)}`);

const dateLong = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'][m - 1];
  return `${d} ${month} ${y}`;
};
const CHECKED_LONG = dateLong(CHECKED);
const CHECKED_HTML = CHECKED_LONG.replace(/ /g, '&nbsp;');

/** "men's suit", "sleeper sofa (with mattress)"; "TV", "DVD" and "Levi's" keep their capitals. */
const lower = (name) =>
  name.replace(/[A-Za-z][A-Za-z']*/g, (w) => (/^[A-Z][a-z]/.test(w) && !/^Levi/.test(w) ? w.toLowerCase() : w));

const rowsOf = (item) =>
  item.rows
    .map(([src, section, label, low, high]) => ({ src, section, label, low, high }))
    .sort((a, b) => SOURCE_ORDER.indexOf(a.src) - SOURCE_ORDER.indexOf(b.src));

/** What a row is called in running text: "men's suit", "sofa". */
function rowName(r) {
  const who = r.section.match(/^(Men's|Women's|Children's)/);
  return who ? `${who[1].toLowerCase()} ${lower(r.label)}` : lower(r.label);
}

function summary(item) {
  const rows = rowsOf(item);
  const sa = rows.filter((r) => r.src === 'sa');
  const gw = rows.filter((r) => r.src !== 'sa');
  const gwSources = [...new Set(gw.map((r) => r.src))];
  const gwLow = gw.length ? Math.min(...gw.map((r) => r.low)) : null;
  const gwHigh = gw.length ? Math.max(...gw.map((r) => r.high)) : null;
  return { rows, sa, gw, gwSources, gwLow, gwHigh, sources: [...new Set(rows.map((r) => r.src))] };
}

const guideCount = (n) => (n === 1 ? 'one regional Goodwill guide' : `${['', 'one', 'two', 'three', 'four'][n] || n} regional Goodwill guides`);

/** One sentence per item, used in the lede, the FAQ and the meta description. */
function answer(item, s, { html }) {
  const r = html ? rangeHtml : range;
  const name = html ? typo : plain;
  const parts = [];
  if (s.sa.length) {
    const shown = s.sa.slice(0, 3).map((x) => `${name(rowName(x))}, ${r(x.low, x.high)}`);
    const more = s.sa.length > 3 ? ` (${s.sa.length - 3} more rows below)` : '';
    parts.push(`Salvation Army Donation Value Guide: ${shown.join('; ')}${more}.`);
  }
  if (s.gw.length) {
    parts.push(
      s.gw.length === 1
        ? `One regional Goodwill guide: ${name(rowName(s.gw[0]))}, ${r(s.gw[0].low, s.gw[0].high)}.`
        : `${cap(guideCount(s.gwSources.length))} range from ${money(s.gwLow)} to ${money(s.gwHigh)}, depending on the store and the exact item.`,
    );
  }
  return parts.join(' ');
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
function joinList(xs) {
  if (xs.length <= 1) return xs.join('');
  if (xs.length === 2) return `${xs[0]} and ${xs[1]}`;
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

function faqFor(item, s) {
  return [
    {
      q: `What value can I claim for ${item.noun}?`,
      a: `${answer(item, s, { html: false })} Pick a figure inside the range that fits the item’s age and condition. The IRS calls this fair market value: what a buyer would pay for it used (IRS Publication 561).`,
    },
    {
      q: `Does Goodwill or the Salvation Army set the value of ${item.noun}?`,
      a: `No. The Salvation Army says it does not set a valuation on your donation, and Goodwill of Central & Northern Arizona says it cannot assign a tax value for you. You choose the value; the guides show what similar items sell for in their stores.`,
    },
    {
      q: `Do I need Form 8283 for ${item.noun}?`,
      a: `Only if your total deduction for all noncash gifts in the year is more than $500. If one item, or a group of similar items, is worth more than $5,000, you generally also need a qualified written appraisal. IRS Publication 526 and the Form 8283 instructions have the details. This is general information, not tax advice.`,
    },
  ];
}

const faqJsonLd = (faq) =>
  JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
    null,
    2,
  );

// ---------------------------------------------------------------- page shell

function page({ dir, title, description, h1, body, ldjson, backHref, backLabel, script = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- GENERATED by scripts/thriftworth-values.mjs from data/thriftworth-values.json.
     Do not edit this file; edit the data or the script and re-run both
     scripts/thriftworth-values.mjs and build.mjs. Every figure is copied from
     the guide it links to (checked ${CHECKED}). -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://lonexa.ai/${dir}">

<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://lonexa.ai/${dir}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">

<script type="application/ld+json">
${ldjson}
</script>
${script}</head>
<body>

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
      <a href="/thriftworth/">${APP}</a>
      <a href="/thriftworth/value/">All items</a>
      <a href="/thriftworth/privacy/">Privacy</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="${backHref}">&larr; ${backLabel}</a>
    <h1>${h1}</h1>
${body}
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. Not affiliated with, endorsed by or sponsored by The Salvation Army or Goodwill Industries.</span>
    <span>
      <a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;
      <a href="/thriftworth/privacy/">Privacy</a> &nbsp;&middot;&nbsp;
      <a href="/thriftworth/terms/">Terms</a>
    </span>
  </footer>
</div>

</body>
</html>
`;
}

const taxSection = `
    <h2>How to log this for your taxes</h2>
    <p>
      This only matters if you itemize deductions. It is general information,
      not tax advice; your tax preparer has the final word.
    </p>
    <ul>
      <li><strong>Keep a list as you go:</strong> the date, the charity and
        drop-off location, each item, its condition and the value you chose.
        Keep the receipt the donation door gives you.</li>
      <li><strong>Good used condition or better.</strong> The IRS generally
        allows no deduction for clothing or household items that aren&rsquo;t
        (<a href="${IRS.p526}">Publication 526</a>).</li>
      <li><strong>$250 or more in one gift:</strong> you need a written
        acknowledgment from the charity
        (<a href="${IRS.ack}">IRS: written acknowledgments</a>).</li>
      <li><strong>More than $500 in noncash gifts for the year:</strong> file
        <a href="${IRS.f8283}">Form 8283</a> with your return.</li>
      <li><strong>More than $5,000 for one item or a group of similar items</strong>
        (all your clothing counts as one group, for example): you generally need a
        qualified written appraisal, and Section B of Form 8283.</li>
      <li><strong>How to value anything:</strong> <a href="${IRS.p561}">IRS Publication 561,
        Determining the Value of Donated Property</a>.</li>
    </ul>`;

function thriftworthSection(item, s, dir) {
  const inApp = item.inApp && s.sa.length;
  const which = inApp
    ? `The app has the Salvation Army guide built in, including ${typo(joinList(s.sa.map(rowName).slice(0, 3)))}${s.sa.length > 3 ? ' and the rest of the rows above' : ''}. Pick the item and its condition and it suggests a value: good condition uses the low end of the range, like new the high end. You can change any figure.`
    : `The app has the Salvation Army guide built in, and ${typo(lower(item.name))} isn&rsquo;t one of its rows. Add it as your own item with the value you choose from the ranges above; the app marks it as your own estimate, so you always know which figures came from the guide.`;
  return `
    <h2>Logging it on your phone</h2>
    <p>
      <a href="/thriftworth/">${APP}</a> is our Android donation
      tracker. Once installed, it is called ThriftWorth on your phone.
      ${which}
    </p>
    <p>
      It keeps a photo of each receipt inside the app, adds up the year, and
      tells you when you reach the $250, $500 and $5,000 points above. Your
      records stay on your phone, with no account. Logging is free;
      <strong>Pro is a one-time US$7.99 purchase</strong> that adds
      a Form 8283 worksheet PDF and a statement for each drop-off.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get it on Google Play &rarr;</a>
    </p>`;
}

function sourcesSection(keys) {
  return `
    <h2>Sources</h2>
    <p>Each figure above was copied from these pages, read on ${CHECKED_HTML}:</p>
    <ul>
${keys.map((k) => `      <li><a href="${SOURCES[k].url}">${typo(SOURCES[k].name)}</a>. ${typo(SOURCES[k].note)}</li>`).join('\n')}
    </ul>`;
}

// ---------------------------------------------------------------- item pages

function itemPage(item) {
  const dir = `thriftworth/value/${item.slug}/`;
  const s = summary(item);
  const faq = faqFor(item, s);
  const short = lower(item.name);

  const table = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Guide</th><th>Listed as</th><th>Low</th><th>High</th></tr>
        </thead>
        <tbody>
${s.rows
  .map(
    (r) =>
      `          <tr><td><a href="${SOURCES[r.src].url}">${typo(SOURCES[r.src].short)}</a></td><td>${typo(r.section)} &rsaquo; ${typo(r.label)}</td><td>${money(r.low)}</td><td>${money(r.high)}</td></tr>`,
  )
  .join('\n')}
        </tbody>
      </table>
    </div>`;

  const related = ITEMS.filter((x) => x.group === item.group && x.slug !== item.slug);

  const body = `    <p class="updated">Copied from ${s.sources.length === 1 ? 'one published guide' : `${s.sources.length} published guides`}, last read ${CHECKED_HTML}.</p>

    <p class="lede">
      ${answer(item, s, { html: true })}
    </p>
    <p>
      Below is what each guide prints, linked to the page it comes from.
      None of these charities sets the value of your donation: you do, using
      what the item would sell for used
      (<a href="${IRS.p561}">IRS Publication 561</a>).
    </p>

    <h2>The ranges, guide by guide</h2>${table}
    <p>
      Goodwill guides are written by each regional Goodwill for its own stores,
      so they differ from each other and from the Salvation Army&rsquo;s.${s.sources.includes('gwwy') ? ' The Goodwill Wyoming list is dated 2012, so treat it as the oldest of these.' : ''}
    </p>

    <h2>Picking a number in the range</h2>
    <p>
      The Salvation Army&rsquo;s instruction is the whole method: <em>&ldquo;choose
      a value within this range that reflects your item&rsquo;s relative age and
      quality.&rdquo;</em> Newer, little-worn and better-made items sit toward the
      high end; older, worn or dated ones toward the low end. If your
      ${typo(short)} is worth noticeably more than any guide suggests, a
      receipt, a photo or a comparable listing helps back up the figure.
    </p>${item.tip ? `\n    <p>${typo(item.tip)}</p>` : ''}
${taxSection}
${thriftworthSection(item, s, dir)}

    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${typo(q)}</h3>\n    <p>${typo(a)}</p>`).join('\n')}

    <h2>More ${typo(GROUPS[item.group].toLowerCase())}</h2>
    <ul>
${related.map((x) => `      <li><a href="/thriftworth/value/${x.slug}/">${typo(x.name)} donation value</a></li>`).join('\n')}
      <li><a href="/thriftworth/value/">Every item</a></li>
    </ul>
${sourcesSection(s.sources)}
`;

  const nGuides = s.sources.length === 1 ? 'a published guide' : `${s.sources.length} published guides`;
  return {
    dir,
    html: page({
      dir,
      title: `${item.name} donation value: Goodwill and Salvation Army guides | Lonexa`,
      description: `What ${item.noun} is worth for a tax deduction: low and high values from ${nGuides}, each linked, plus how to log it and when Form 8283 applies.`,
      h1: `${typo(item.name)} donation value`,
      body,
      ldjson: faqJsonLd(faq),
      backHref: '/thriftworth/value/',
      backLabel: 'Donation values',
    }),
  };
}

// ---------------------------------------------------------------- index page

function indexPage() {
  const dir = 'thriftworth/value/';
  const faq = [
    {
      q: 'How much can I deduct for clothes and household items I donate?',
      a: 'Their fair market value: what a buyer would pay for each item used, in its condition (IRS Publication 561). The Salvation Army and several regional Goodwills publish guides with a low and high figure for common items. This index links each item to the figures every guide prints. Clothing and household items generally have to be in good used condition or better.',
    },
    {
      q: 'Is there an official Goodwill donation value guide?',
      a: 'Each regional Goodwill writes its own, based on what sells in its stores, so the figures differ. This index uses the guides from Goodwill of Central & Northern Arizona, Goodwill Northern New England, Goodwill Central Coast in California and Goodwill of Wyoming, alongside the Salvation Army guide.',
    },
    {
      q: 'When do I need Form 8283 or an appraisal?',
      a: 'Form 8283 is required when your total deduction for noncash gifts in the year is more than $500. A qualified written appraisal is generally required when one item, or a group of similar items, is worth more than $5,000. See IRS Publication 526. This is general information, not tax advice.',
    },
  ];

  const groups = Object.entries(GROUPS)
    .map(([key, label]) => {
      const rows = ITEMS.filter((x) => x.group === key)
        .map((item) => {
          const s = summary(item);
          const sa = s.sa.length
            ? rangeHtml(Math.min(...s.sa.map((r) => r.low)), Math.max(...s.sa.map((r) => r.high)))
            : '&mdash;';
          const gw = s.gw.length ? `${rangeHtml(s.gwLow, s.gwHigh)} <small>(${s.gwSources.length})</small>` : '&mdash;';
          return `          <tr><td><a href="/thriftworth/value/${item.slug}/">${typo(item.name)}</a></td><td>${sa}</td><td>${gw}</td></tr>`;
        })
        .join('\n');
      return `
    <h2 id="${key}">${typo(label)}</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Item</th><th>Salvation Army</th><th>Goodwill guides</th></tr>
        </thead>
        <tbody>
${rows}
        </tbody>
      </table>
    </div>`;
    })
    .join('\n');

  const body = `    <p class="updated">${ITEMS.length} items, every figure copied from a published guide, last read ${CHECKED_HTML}.</p>

    <p class="lede">
      What is a used sofa, a bag of kids&rsquo; clothes or a box of books worth
      as a donation? The Salvation Army and several regional Goodwills publish
      guides with a low and a high figure for common items. Each page here puts
      those figures side by side, links every one to the guide it came from, and
      explains how to log the donation for your taxes.
    </p>
    <p>
      The table shows the widest range across each guide&rsquo;s rows for an item
      (men&rsquo;s, women&rsquo;s and children&rsquo;s together, for clothing),
      and in brackets how many Goodwill guides list it. Open an item for the
      exact rows. An item a guide doesn&rsquo;t list is shown as &mdash;.
    </p>
    <p>
      Have a whole bag? <a href="/thriftworth/bag-of-clothes-donation-value/">Add up a bag of clothes</a>.
      Gave to Goodwill? <a href="/thriftworth/goodwill-donation-receipt/">Find your receipt page</a>.
      Want a list to keep? Print our <a href="/thriftworth/donation-record-sheet/">donation record sheet</a>.
      Used ItsDeductible? See <a href="/thriftworth/itsdeductible-alternative/">what can replace it</a>.
    </p>
    <form class="calc" id="value-lookup" autocomplete="off">
      <div class="calc-field"><label for="v-item">Look up one item</label><input id="v-item" name="item" type="search" maxlength="40"></div>
      <div class="calc-out" id="value-lookup-out" aria-live="polite"></div>
      <noscript><p>The lookup needs JavaScript. Every item is in the tables below.</p></noscript>
    </form>
    <p>
      Jump to:
      ${Object.entries(GROUPS).map(([k, l]) => `<a href="#${k}">${typo(l)}</a>`).join(' &middot;\n      ')}
    </p>
${groups}
${taxSection}

    <h2>Logging donations on your phone</h2>
    <p>
      <a href="/thriftworth/">${APP}</a> is our Android donation
      tracker. Once installed, it is called ThriftWorth on your phone.
      It has the Salvation Army guide built in: pick an item and its condition and
      it suggests a value from the guide&rsquo;s range, which you can change. It
      keeps receipt photos, adds up the year against the IRS thresholds above, and
      keeps everything on your phone with no account. Logging is free;
      <strong>Pro is a one-time US$7.99 purchase</strong> for the Form
      8283 worksheet and per-drop-off statement PDFs.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get it on Google Play &rarr;</a>
    </p>

    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${typo(q)}</h3>\n    <p>${typo(a)}</p>`).join('\n')}
${sourcesSection(SOURCE_ORDER)}
`;

  return {
    dir,
    html: page({
      dir,
      title: 'Donation value guide: what used clothes, furniture and more are worth | Lonexa',
      description: `Donation values for ${ITEMS.length} common items, from the Salvation Army guide and four regional Goodwill guides, each figure linked to its source, plus how to log donations for taxes.`,
      h1: 'Donation value guide: what used items are worth',
      body,
      ldjson: faqJsonLd(faq),
      backHref: '/thriftworth/',
      backLabel: APP,
      script: '<script type="module" src="/assets/thriftworth/value-lookup.js"></script>\n',
    }),
  };
}

/** assets/thriftworth/values.js: the index table's figures, for the lookup box. */
function lookupData() {
  const list = ITEMS.map((item) => {
    const s = summary(item);
    return {
      slug: item.slug,
      name: plain(item.name),
      words: [...new Set(item.rows.flatMap(([, , label]) => plain(label).toLowerCase().split(/[^a-z0-9’-]+/)))].filter((w) => w.length > 2).join(' '),
      sa: s.sa.length ? range(Math.min(...s.sa.map((r) => r.low)), Math.max(...s.sa.map((r) => r.high))) : '',
      gw: s.gw.length ? range(s.gwLow, s.gwHigh) : '',
    };
  });
  return `// Made by scripts/thriftworth-values.mjs from data/thriftworth-values.json. Do not edit.\nexport const VALUES = ${JSON.stringify(list, null, 1)};\n`;
}

// ---------------------------------------------------------------- checks + write

const slugs = new Set();
for (const item of ITEMS) {
  if (slugs.has(item.slug)) throw new Error(`duplicate slug ${item.slug}`);
  slugs.add(item.slug);
  if (!GROUPS[item.group]) throw new Error(`${item.slug}: unknown group ${item.group}`);
  if (!item.rows.length) throw new Error(`${item.slug}: no rows`);
  for (const [src, , label, lo, hi] of item.rows) {
    if (!SOURCES[src]) throw new Error(`${item.slug}: unknown source ${src}`);
    if (!(lo <= hi)) throw new Error(`${item.slug}: ${label} low ${lo} > high ${hi}`);
  }
  if (item.inApp && !item.rows.some(([src]) => src === 'sa'))
    throw new Error(`${item.slug}: inApp but no Salvation Army row`);
}

const pages = [indexPage(), ...ITEMS.map(itemPage)];
for (const { dir, html } of pages) {
  mkdirSync(new URL(dir, ROOT), { recursive: true });
  writeFileSync(new URL(`${dir}index.html`, ROOT), html);
}
writeFileSync(new URL('assets/thriftworth/values.js', ROOT), lookupData());
console.log(`thriftworth/value/  ${pages.length} pages (${ITEMS.length} items + index)`);

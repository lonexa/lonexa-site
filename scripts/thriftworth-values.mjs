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
import { GUIDE_ITEMS, GUIDE_SECTIONS } from './thriftworth/guide.ts';
import { DISCLAIMER } from './thriftworth/sources.ts';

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
  p505: 'https://www.irs.gov/publications/p505',
  tc506: 'https://www.irs.gov/taxtopics/tc506',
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

function page({ dir, title, description, h1, body, ldjson, backHref, backLabel, script = '', bodyClass = '' }) {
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
<body${bodyClass && ` class="${bodyClass}"`}>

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
      This only matters if you itemize deductions. The new 2026 deduction for
      people who don&rsquo;t itemize is for cash gifts only
      (<a href="${IRS.tc506}">IRS Topic 506</a>). This is general information,
      not tax advice; your tax preparer has the final word.
    </p>
    <ul>
      <li><strong>New for 2026:</strong> only the part of your year&rsquo;s giving
        above 0.5% of your adjusted gross income counts. At $80,000 of income, the
        first $400 doesn&rsquo;t (<a href="${IRS.p505}">Publication 505</a>).</li>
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
    <p>
      Used ItsDeductible before it closed? <a href="/thriftworth/itsdeductible-alternative/">Compare
      six ItsDeductible alternatives</a>, ours included.
    </p>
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

const sentence = (s) => s[0] + s.slice(1).toLowerCase();

/** One Salvation Army row's range, from the guide itself. */
const saRange = (id) => {
  const g = GUIDE_ITEMS.find((x) => x.id === id);
  if (!g) throw new Error(`no Salvation Army row ${id}`);
  return `<span class="num">${rangeHtml(g.lowCents / 100, g.highCents / 100)}</span>`;
};

/** The item page that has this Salvation Army row; the narrowest one when several do. */
const pageFor = (g) =>
  ITEMS.filter((x) => x.rows.some(([src, section, label]) => src === 'sa' && section === g.section && label === g.name))
    .sort((a, b) => a.rows.length - b.rows.length)[0];

const GW_HEAD = { gwaz: 'Arizona', gwnne: 'Northern New England', gwcc: 'Central Coast, CA', gwwy: 'Wyoming (2012 list)' };

/** Every item, one column per guide. */
function sideBySide() {
  return Object.entries(GROUPS)
    .map(([key, label]) => `
    <h3 id="${key}">${typo(label)}</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Item</th><th>Salvation Army</th>${GOODWILL.map((k) => `<th>${GW_HEAD[k]}</th>`).join('')}</tr>
        </thead>
        <tbody>
${ITEMS.filter((x) => x.group === key)
  .map((item) => {
    const cells = SOURCE_ORDER.map((k) => {
      const rows = item.rows.filter(([src]) => src === k);
      return rows.length ? `<td class="num">${rangeHtml(Math.min(...rows.map((r) => r[3])), Math.max(...rows.map((r) => r[4])))}</td>` : '<td>&mdash;</td>';
    });
    return `          <tr><td><a href="/thriftworth/value/${item.slug}/">${typo(item.name)}</a></td>${cells.join('')}</tr>`;
  })
  .join('\n')}
        </tbody>
      </table>
    </div>`)
    .join('\n');
}

/** The Salvation Army's own list, in its own sections. */
function salvationArmyList() {
  return GUIDE_SECTIONS.map((section) => `
    <h3>${typo(sentence(section))}</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Item</th><th>Low</th><th>High</th></tr>
        </thead>
        <tbody>
${GUIDE_ITEMS.filter((g) => g.section === section)
  .map((g) => {
    const to = pageFor(g);
    const name = to ? `<a href="/thriftworth/value/${to.slug}/">${typo(g.name)}</a>` : typo(g.name);
    return `          <tr><td>${name}</td><td>${money(g.lowCents / 100)}</td><td>${money(g.highCents / 100)}</td></tr>`;
  })
  .join('\n')}
        </tbody>
      </table>
    </div>`).join('\n');
}

function indexPage() {
  const dir = 'thriftworth/value/';
  const faq = [
    {
      q: 'Is there an official Goodwill donation value guide for 2026?',
      a: 'Not one for the whole country that we could find. Each regional Goodwill prices its own stores, and some publish a guide, so the figures differ. This page uses the guides from Goodwill of Central & Northern Arizona, Goodwill Northern New England and Goodwill Central Coast in California, plus the older list Goodwill Industries International compiled, which Goodwill of Wyoming still has on its site.',
    },
    {
      q: 'How much can I deduct for clothes and household items I donate?',
      a: 'Their fair market value: what a buyer would pay for each item used, in its condition (IRS Publication 561). Clothing and household items generally have to be in good used condition or better. You have to itemize, and from tax year 2026 only the part of your year’s giving above 0.5% of your adjusted gross income counts.',
    },
    {
      q: 'Can I deduct Goodwill donations if I take the standard deduction?',
      a: 'No. Starting with tax year 2026, people who don’t itemize can deduct up to $1,000 of gifts to charity, or $2,000 filing jointly, but only cash gifts. Donated clothes and furniture count only if you itemize on Schedule A.',
    },
    {
      q: 'Do Goodwill and the Salvation Army put a value on my receipt?',
      a: 'No. The receipt shows that you gave; you choose the value of each item and keep a list of how you got there. Their guides show what similar items sell for in their stores.',
    },
    {
      q: 'When do I need Form 8283 or an appraisal?',
      a: 'Form 8283 is required when your total deduction for noncash gifts in the year is more than $500. A qualified written appraisal is generally required when one item, or a group of similar items, is worth more than $5,000. See IRS Publication 526. This is general information, not tax advice.',
    },
  ];

  const body = `    <p class="updated">Every figure is copied from the charities&rsquo; own guides. Last read ${CHECKED_HTML}.</p>

    <p class="lede">
      By the Salvation Army&rsquo;s guide, a men&rsquo;s shirt is worth
      <strong>${saRange('men-shirt')}</strong>, a women&rsquo;s dress <strong>${saRange('women-dress')}</strong>,
      a dresser with a mirror <strong>${saRange('furn-dresser-w-mirror')}</strong> and a sofa <strong>${saRange('furn-sofa')}</strong>.
      Goodwill has no single list: each region prices its own stores. Look up what
      you gave, or add up the whole load, and see every guide side by side.
    </p>
    <aside class="gov-disclaimer" role="note" aria-label="Disclaimer">
      <strong>Disclaimer:</strong> ${DISCLAIMER} (ThriftWorth is the name on your phone of our app, ${APP}.) <a href="#sources">Sources&nbsp;&darr;</a>
    </aside>

    <h2 id="calculator">Donation value calculator</h2>
    <form class="calc" id="value-lookup" autocomplete="off">
      <div class="calc-field"><label for="v-item">What did you give?</label><input id="v-item" name="item" type="search" maxlength="40" placeholder="jeans, crib, lamp"></div>
      <div class="calc-out" id="value-lookup-out" aria-live="polite"></div>
      <div id="value-list" hidden></div>
      <noscript><p>The calculator needs JavaScript. Every item is in the tables on this page.</p></noscript>
    </form>
    <p>
      What you type stays on this page and is gone when you close it. To keep a
      running list with photos of your receipts, do this every time with
      <a href="${playHref(dir)}">${APP}</a>, free on Google Play.
    </p>
    <p>
      Jump to: <a href="#side-by-side">Goodwill and Salvation Army side by side</a> &middot;
      <a href="#salvation-army">The Salvation Army&rsquo;s full list</a> &middot;
      <a href="#which-figure">Which figure to use</a> &middot;
      <a href="#taxes">2026 tax rules</a>
    </p>

    <h2 id="side-by-side">Goodwill and Salvation Army values side by side</h2>
    <p>
      The lowest and highest figure each guide prints for an item, with
      men&rsquo;s, women&rsquo;s and children&rsquo;s together. Open an item for
      the exact rows. &mdash; means that guide doesn&rsquo;t list it.
    </p>
    <p>
      ${Object.entries(GROUPS).map(([k, l]) => `<a href="#${k}">${typo(l)}</a>`).join(' &middot;\n      ')}
    </p>
${sideBySide()}

    <h2 id="salvation-army">Salvation Army donation value guide: the full list</h2>
    <p>
      All ${GUIDE_ITEMS.length} items in
      <a href="${SOURCES.sa.url}">the Salvation Army&rsquo;s guide</a>, in its own
      sections. Not every store takes every item, so call yours first about
      anything big.
    </p>
${salvationArmyList()}

    <h2 id="which-figure">Which figure to use</h2>
    <ul>
      <li><strong>Good used condition:</strong> near the low figure. <strong>Like new:</strong>
        near the high one. The Salvation Army says to choose by &ldquo;your
        item&rsquo;s relative age and quality.&rdquo;</li>
      <li><strong>Goodwill or Salvation Army?</strong> Use the guide closest to where
        you gave, if it has one. Regional prices differ: a used sofa tops out at
        $125 in one Goodwill guide and $500 in another.</li>
      <li><strong>Skip the &ldquo;30% of what you paid&rdquo; shortcut.</strong> One
        Goodwill guide suggests it for items that aren&rsquo;t listed, but the IRS
        says used clothing &ldquo;does not lend itself to fixed formulas or
        methods&rdquo; (<a href="${IRS.p561}">Publication 561</a>). Check what the
        same thing sells for used instead.</li>
      <li><strong>Stained, torn or broken?</strong> Leave it off the list.</li>
    </ul>
    <p>
      Have a whole bag? <a href="/thriftworth/bag-of-clothes-donation-value/">See what three example bags add up to</a>.
      Gave to Goodwill? <a href="/thriftworth/goodwill-donation-receipt/">Find your receipt page</a>.
      Want paper? Print our <a href="/thriftworth/donation-record-sheet/">donation record sheet</a>.
      Used ItsDeductible? See <a href="/thriftworth/itsdeductible-alternative/">what can replace it</a>.
    </p>
${taxSection.replace('<h2>How to log this for your taxes</h2>', '<h2 id="taxes">Claiming it on your 2026 taxes</h2>')}
    <p>
      Will itemizing beat the standard deduction? For 2026 that is $16,100 if
      you&rsquo;re single, $24,150 for a head of household and $32,200 for a married
      couple filing jointly, before the extra for age 65 or blindness
      (<a href="${IRS.p505}">Publication 505</a>). If your deductions, gifts
      included, come to less, donated goods won&rsquo;t lower your federal tax.
    </p>

    <h2>Logging donations on your phone</h2>
    <p>
      <a href="/thriftworth/">${APP}</a> is our Android donation
      tracker. Once installed, it is called ThriftWorth on your phone.
      It has the Salvation Army guide built in: pick an item and its condition and
      it suggests a value from the guide&rsquo;s range, which you can change. It
      keeps receipt photos, adds up the year against the $250, $500 and $5,000
      points above, and keeps everything on your phone with no account. Logging is
      free; <strong>Pro is a one-time US$7.99 purchase</strong> for the Form
      8283 worksheet and per-drop-off statement PDFs.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get it on Google Play &rarr;</a>
    </p>

    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${typo(q)}</h3>\n    <p>${typo(a)}</p>`).join('\n')}
${sourcesSection(SOURCE_ORDER).replace('<h2>Sources</h2>', '<h2 id="sources">Sources</h2>')}
    <p>Tax rules, read the same day:</p>
    <ul>
      <li><a href="${IRS.p561}">IRS Publication 561</a>: how used clothing and household items are valued.</li>
      <li><a href="${IRS.p526}">IRS Publication 526</a>: good used condition and which records to keep.</li>
      <li><a href="${IRS.p505}">IRS Publication 505 (2026)</a>: the 0.5% rule and the 2026 standard deduction.</li>
      <li><a href="${IRS.tc506}">IRS Topic 506</a>: the 2026 deduction for people who don&rsquo;t itemize is for cash gifts.</li>
      <li><a href="${IRS.ack}">IRS: written acknowledgments</a>: gifts of $250 or more.</li>
      <li><a href="${IRS.f8283}">IRS: About Form 8283</a>: who files it.</li>
    </ul>
`;

  return {
    dir,
    html: page({
      dir,
      title: 'Goodwill & Salvation Army donation value guide 2026 | Lonexa',
      description: `What Goodwill and the Salvation Army say used clothes, furniture and ${ITEMS.length} common items are worth, side by side, with a calculator that adds up your list for taxes.`,
      h1: 'Goodwill and Salvation Army donation value guide, 2026',
      body,
      ldjson: faqJsonLd(faq),
      backHref: '/thriftworth/',
      backLabel: APP,
      bodyClass: 'clear-labels',
      script: '<script type="module" src="/assets/thriftworth/value-lookup.js"></script>\n',
    }),
  };
}

/** assets/thriftworth/values.js: every row of every guide, for the calculator. */
function lookupData() {
  const row = ([src, section, label, low, high]) => [src, `${plain(section)} › ${plain(label)}`, low, high];
  const list = ITEMS.map((item) => ({
    slug: item.slug,
    name: plain(item.name),
    words: [...new Set(rowsOf(item).map((r) => plain(`${r.section} ${r.label}`).toLowerCase()).join(' ').split(/[^a-z0-9’-]+/).filter((w) => w.length > 2))].join(' '),
    rows: rowsOf(item).map((r) => row([r.src, r.section, r.label, r.low, r.high])),
  }));
  // Salvation Army rows with no page of their own.
  for (const g of GUIDE_ITEMS) {
    if (!pageFor(g)) list.push({ slug: '', name: plain(g.name), words: '', rows: [row(['sa', g.section, g.name, g.lowCents / 100, g.highCents / 100])] });
  }
  const names = Object.fromEntries(SOURCE_ORDER.map((k) => [k, SOURCES[k].short + (k === 'gwwy' ? ' (2012 list)' : '')]));
  return `// Made by scripts/thriftworth-values.mjs from data/thriftworth-values.json. Do not edit.
export const GUIDES = ${JSON.stringify(names)};
export const VALUES = [
${list.map((v) => JSON.stringify(v)).join(',\n')}
];
`;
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

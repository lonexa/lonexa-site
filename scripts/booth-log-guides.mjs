/**
 * Generates the Booth Log money guides:
 *
 *   booth-log/guides/index.html          the hub: "was this show worth it?" calculator
 *   booth-log/guides/<question>/         one page per real question (8)
 *   assets/booth-log/guides/domain/*.js  the app's money/time/ledger code, for the calculator
 *
 * Run it, then build.mjs (sitemap + the Play-link referrer check), then the test:
 *
 *   node scripts/booth-log-guides.mjs && node build.mjs && node --test scripts/booth-log-guides.test.mjs
 *
 * **Every figure on these pages is worked out by Booth Log's own code.**
 * scripts/booth-log/{money,time,ledger,types}.ts are byte-for-byte copies of the
 * app's src/domain/ files (lonexa-booth-log). Do not edit them here; when the
 * app's copy changes, copy it over again and re-run this. The calculator and
 * this generator both go through assets/booth-log/guides/show.js, which only
 * turns typed inputs into the app's inputs and calls the app's functions. The
 * break-even page has its own form, assets/booth-log/guides/break-even.js, which
 * adds a card fee and calls the app's breakEven().
 *
 * Each figure on a page is wrapped in an element carrying the calculation and
 * its arguments (data-calc, data-args, data-field), which is what the test
 * re-computes with the app's own module.
 *
 * The real search queries behind each page are in data/booth-log-guides.json.
 * Like the other generators, this only creates and overwrites files.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

import {
  FIELDS,
  IRS_RATE,
  formatCents,
  formatDuration,
  maxBoothFee,
  rankByHour,
  reconcileStock,
  settleShow,
  worthIt,
} from '../assets/booth-log/guides/show.js';
import { FIELDS as BREAK_EVEN_FIELDS, itemsToBreakEven, readForm as readBreakEven } from '../assets/booth-log/guides/break-even.js';

const ROOT = new URL('../', import.meta.url);
const DATA = JSON.parse(readFileSync(new URL('data/booth-log-guides.json', ROOT), 'utf8'));
const BASE = 'booth-log/guides/';

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.boothlog';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

// ---------------------------------------------------------------- helpers

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const typo = (s) => esc(s).replace(/'/g, '&rsquo;');
const stripTags = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;/g, '’')
    .replace(/&ndash;/g, '–')
    .replace(/&minus;/g, '−')
    .replace(/&times;/g, '×')
    .replace(/&divide;/g, '÷')
    .replace(/&cent;/g, '¢')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Every calculation a page may print, by name. The test has its own copy, built on the app's module. */
export const CALCS = {
  worthIt: (a) => worthIt(a),
  itemsToBreakEven: (a) => itemsToBreakEven(a),
  maxBoothFee: (a) => maxBoothFee(a.show, a.targetPerHourCents),
  rankByHour: (a) => rankByHour(a),
  settleShow: (a) => settleShow(a.show, a.sales),
  reconcileStock: (a) => reconcileStock(a.stock, a.sales, new Map(a.prices || [])),
};

export const get = (obj, path) => (path === '' ? obj : path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj));

/** How a field is printed. The test uses the same table. */
export const FORMATS = {
  cents: (v) => formatCents(v),
  signed: (v) => formatCents(v, { signed: true }),
  count: (v) => String(v),
  name: (v) => String(v),
  duration: (v) => formatDuration(v),
};

/** A figure, computed now and marked so the test can recompute it. */
function n(calc, args, field, fmt = 'cents') {
  const value = get(CALCS[calc](args), field);
  if (value === null || value === undefined) throw new Error(`${calc} ${field} gave ${value}`);
  const shown = FORMATS[fmt](value);
  return `<span class="num" data-calc="${calc}" data-args="${esc(JSON.stringify(args))}" data-field="${field}" data-fmt="${fmt}">${esc(shown)}</span>`;
}
/** The raw value, for prose decisions (never printed directly). */
const val = (calc, args, field) => get(CALCS[calc](args), field);

const money = (cents) => formatCents(cents);
const IRS = IRS_RATE.cents;
const EARLIER_RATES = IRS_RATE.earlier.map((r) => `${r.cents}&cent; for ${r.dates.replace(' 2026', '')}`).join(', ');

/** A show as the pages describe it. All money in cents, hours in minutes. */
const show = (o) => ({ boothFeeCents: 0, miles: 0, centsPerMile: IRS, otherTravelCents: 0, materialsPct: 30, minutes: 480, salesCents: 0, avgPriceCents: 0, ...o });

/** The settle-up arithmetic for one show, in plain words, every figure marked. */
function working(s, { breakEvenLine = true } = {}) {
  const w = (field, fmt) => n('worthIt', s, field, fmt);
  const lines = [];
  lines.push(
    `Travel: ${s.miles} miles &times; ${s.centsPerMile}&cent; = ${w('mileageCents')}${s.otherTravelCents ? `, plus ${money(s.otherTravelCents)} for parking, tolls or a room = ${w('travelCents')}` : ''}.`,
  );
  lines.push(`Materials: ${s.materialsPct}% of ${w('ledger.grossCents')} in sales = ${w('materialsCents')}.`);
  lines.push(
    `Net: ${w('ledger.grossCents')} &minus; ${w('ledger.cogsCents')} materials &minus; ${w('ledger.boothFeeCents')} booth fee &minus; ${w('ledger.travelCents')} travel = ${w('ledger.netCents', 'signed')}.`,
  );
  lines.push(
    `Per hour: ${w('ledger.netCents')} &times; 60 &divide; ${s.minutes} minutes (${w('ledger.minutes', 'duration')}) = <strong>${w('ledger.netPerHourCents')} an hour</strong>.`,
  );
  if (breakEvenLine)
    lines.push(
      `Break even: each $1 of sales keeps ${w('marginPerDollarCents', 'count')}&cent; after materials, so the ${w('fixedCostsCents')} of booth fee and travel takes ${w('breakEvenSalesCents')} in sales to cover (rounded up to the dollar).`,
    );
  return `<ol class="working">\n${lines.map((l) => `      <li>${l}</li>`).join('\n')}\n    </ol>`;
}

function calculator(preset, lead = '') {
  const p = {};
  for (const [name, , , kind] of FIELDS) {
    if (!(name in preset)) continue;
    const v = preset[name];
    if (kind === 'money') p[name] = v ? (v / 100).toFixed(2).replace(/\.00$/, '') : name === 'avgPriceCents' ? '' : '0';
    else if (kind === 'hours') p[name] = String(v / 60);
    else p[name] = String(v);
  }
  return `
    <h2 id="calculator">Was this show worth it? Calculator</h2>
    <p>${lead}Change any box. It runs Craft Vendor Sales Tracker&rsquo;s own settle-up code in your browser; nothing you type is sent anywhere or saved. Hours can be typed as 7.5 or 7:30.</p>
    <form class="calc" id="calc" data-preset="${esc(JSON.stringify(p))}">
      <noscript><p>The calculator needs JavaScript. The worked examples on this page work without it.</p></noscript>
    </form>
    <script type="module" src="/assets/booth-log/guides/show.js"></script>`;
}

/** The break-even form: no sales needed, with a cost in dollars and a card fee. */
function breakEvenCalculator() {
  return `
    <h2 id="calculator">Craft fair break-even calculator</h2>
    <p>Change any box to your own numbers. The card fee starts at 2.6% + 15&cent; as an example: type the rate your card reader charges, or leave both boxes empty if you only take cash. It runs in your browser; nothing you type is sent anywhere or saved.</p>
    <form class="calc" id="break-even">
      <noscript><p>The calculator needs JavaScript. The worked example on this page works without it.</p></noscript>
    </form>
    <p class="small">Already know your sales? <a href="/${BASE}#calculator">Was this show worth it?</a> gives the profit and what the day paid per hour.</p>
    <script type="module" src="/assets/booth-log/guides/break-even.js"></script>`;
}

function boothLogSection(dir) {
  return `
    <h2>Let the app keep the numbers at the table</h2>
    <p>
      <a href="/booth-log/">Craft Vendor Sales Tracker</a> is our Android app for craft show and market vendors. Add your
      products once with a price and what each costs to make, tap each sale (cash, card or other), and when you pack
      up, type the booth fee, travel and hours. It shows the net and the net per hour line by line, using the same
      code as this page. On the selling screen it also counts how many more of your best item would cover the day.
    </p>
    <p>
      Free to download, with no account, no ads and no signal needed; your records stay on your phone. Free covers
      selling, the pack list and count-back, every show&rsquo;s full result with its net per hour, and a CSV of
      everything. <strong>Pro is a one-time US$12.99 purchase</strong>, not a subscription, that ranks
      every show by what it paid per hour, adds up the season, and makes a season CSV and PDF for your accountant.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get Craft Vendor Sales Tracker on Google Play &rarr;</a>
    </p>`;
}

function faqBlock(faq) {
  return `
    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${typo(q)}</h3>\n    <p>${a}</p>`).join('\n')}`;
}

const faqJsonLd = (faq) =>
  JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: stripTags(a) } })),
    },
    null,
    2,
  ).replace(/</g, '\\u003c');

const EXAMPLE_NOTE = `<p class="small">The shows on this page are made-up examples to show the arithmetic, not averages. We have not found a survey of craft fair sales we would trust, so this page does not quote one.</p>`;

function related(dir) {
  const items = PAGES.filter((p) => p.dir !== dir).map((p) => `      <li><a href="/${p.dir}">${p.linkText}</a></li>`);
  // The guides outside /booth-log/guides/. The hub links the first one in its text already.
  if (dir !== BASE) items.push('      <li><a href="/booth-log/how-much-change-for-a-craft-fair/">How much change to bring to a craft fair</a></li>');
  items.push('      <li><a href="/booth-log/best-pos-for-craft-fairs/">Card readers for craft fairs compared</a></li>');
  return `
    <h2>More guides</h2>
    <ul>
${items.join('\n')}
    </ul>`;
}

function page({ dir, title, description, h1, body, faq }) {
  const isHub = dir === BASE;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="scripts/booth-log-guides.mjs from data/booth-log-guides.json (checked ${DATA.checked})">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://lonexa.ai/${dir}">

<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://lonexa.ai/${dir}">
<meta property="og:image" content="https://lonexa.ai/assets/booth-log/1-paid-per-hour.png">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">

<script type="application/ld+json">
${faqJsonLd(faq)}
</script>
</head>
<body>

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
      <a href="/booth-log/">Craft Vendor Sales Tracker</a>
      <a href="/booth-log/guides/">Guides</a>
      <a href="/booth-log/privacy/">Privacy</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="${isHub ? '/booth-log/' : '/booth-log/guides/'}">&larr; ${isHub ? 'Craft Vendor Sales Tracker' : 'All craft fair guides'}</a>
    <h1>${h1}</h1>
${body}
${related(dir)}
${faqBlock(faq)}
${boothLogSection(dir)}
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. No ads, no affiliate links. Not affiliated with, endorsed by or sponsored by any craft fair, market organizer, payment company or marketplace. Not tax advice.</span>
    <span>
      <a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;
      <a href="/booth-log/privacy/">Privacy</a> &nbsp;&middot;&nbsp;
      <a href="/booth-log/terms/">Terms</a>
    </span>
  </footer>
</div>

</body>
</html>
`;
}

const table = (head, rows) => `
    <div class="table-wrap"><table>
      <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>
${rows.map((r) => `        <tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
      </tbody>
    </table></div>`;

const answer = (html) => `
    <div class="safety">
      <p>${html}</p>
    </div>`;

// ---------------------------------------------------------------- the pages

const SLUGS = {
  worth: 'is-a-craft-fair-worth-it',
  breakEven: 'craft-fair-break-even',
  fee: 'how-much-booth-fee-is-too-much',
  mileage: 'craft-fair-mileage',
  hourly: 'craft-fair-profit-per-hour',
  make: 'how-much-can-you-make-at-a-craft-fair',
  stock: 'how-much-inventory-to-bring-to-a-craft-show',
  track: 'how-to-track-sales-at-a-craft-fair',
};
const link = (k, text) => `<a href="/${BASE}${SLUGS[k]}/">${text}</a>`;

// The hub's example show, also the calculator's default.
const HUB = show({ salesCents: 48000, boothFeeCents: 7500, miles: 42, materialsPct: 30, minutes: 480, avgPriceCents: 2000 });

function hub() {
  const dir = BASE;
  const s = HUB;
  const faq = [
    {
      q: 'How do I work out if a craft fair was worth it?',
      a: `Take your sales, subtract what the sold items cost you in materials, the booth fee and travel. That is the net. Divide it by every hour the show took, including setup and packing down. If that hourly figure is more than you would accept for your time, the show was worth it on money alone. In the example on this page, ${money(s.salesCents)} in sales came to ${n('worthIt', s, 'ledger.netPerHourCents')} an hour.`,
    },
    {
      q: 'What counts as travel?',
      a: `Whatever getting there cost: fuel or a per-mile figure, tolls, parking, and a room if you stayed over. The calculator uses the IRS business rate of ${IRS_RATE.cents}&cent; a mile (for driving from ${IRS_RATE.from}) as a stand-in for what driving costs; type your own if you prefer.`,
    },
    {
      q: 'What should I put for materials?',
      a: 'What the items you sold cost you to make, as a share of their price. If a $20 item takes $6 of supplies, that is 30%. Craft Vendor Sales Tracker works this out per item from the cost you enter for each product, frozen at the moment it sells.',
    },
    {
      q: 'Does the calculator save or send what I type?',
      a: 'No. It runs in your browser, with no tracking, no cookies and nothing stored.',
    },
  ];
  const guides = PAGES.filter((p) => p.dir !== BASE)
    .map((p) => `      <li><a href="/${p.dir}">${p.linkText}</a>: ${p.blurb}</li>`)
    .join('\n');
  const body = `
    <p class="lede">Type in one show: sales, booth fee, miles, materials and hours. You get what the show paid you per hour after every cost, and the sales it takes just to break even.</p>
${calculator(s)}

    <h2>How the answer is worked out</h2>
    <p>These are the five sums Craft Vendor Sales Tracker does when you settle up a show. With the calculator&rsquo;s starting example (a one-day show, ${money(s.salesCents)} in sales):</p>
    ${working(s)}
    <p>The app does it the same way, except materials come from each item&rsquo;s own cost, frozen when it sold, and travel is one dollar figure you type in. Booth fee, travel and materials are all real costs, so a show can take in plenty and still lose money: the net can be negative, and the app shows it as a loss.</p>
    ${EXAMPLE_NOTE}

    <h2>Guides to one question each</h2>
    <ul>
${guides}
    </ul>

    <h2>Before the show</h2>
    <ul>
      <li><a href="/booth-log/how-much-change-for-a-craft-fair/">How much change to bring to a craft fair</a>: which bills you need for your prices, and a cash box check for closing time</li>
    </ul>

    <h2>Where to sell</h2>
    <ul>
      <li><a href="/booth-log/craft-fairs/kentucky/">Craft fairs in Kentucky 2027</a>: dates, booth fees and vendor application deadlines for 30 shows, with a deadlines calendar</li>
    </ul>

    <h2>Sources</h2>
    <ul>
      <li>The arithmetic: Craft Vendor Sales Tracker&rsquo;s own code (settle-up, net per hour and break-even), copied unchanged.</li>
      <li>Mileage rate: <a href="${IRS_RATE.url}">IRS standard mileage rates</a>, ${IRS_RATE.cents}&cent; a mile from ${IRS_RATE.from}. In 2026: ${EARLIER_RATES}.</li>
    </ul>`;
  return {
    dir,
    title: 'Craft fair profit calculator: was this show worth it?',
    description: `Free craft fair profit calculator. Sales, booth fee, mileage, materials and hours in; profit per hour and break-even sales out. No sign-up, nothing saved.`,
    h1: 'Craft fair profit calculator: was this show worth it?',
    body,
    faq,
  };
}

// ---- 1. Is a craft fair worth it?
const MARKET = show({ name: 'Saturday market', salesCents: 39000, boothFeeCents: 4000, miles: 24, materialsPct: 30, minutes: 360 });
const FESTIVAL = show({ name: 'Two-day festival', salesCents: 118000, boothFeeCents: 22500, miles: 180, otherTravelCents: 1500, materialsPct: 30, minutes: 1260 });

function worthPage() {
  const dir = `${BASE}${SLUGS.worth}/`;
  const both = [MARKET, FESTIVAL];
  const top = val('rankByHour', both, '0');
  if (top !== 'Saturday market') throw new Error('worth page story no longer holds');
  if (!(val('worthIt', FESTIVAL, 'ledger.netCents') > val('worthIt', MARKET, 'ledger.netCents'))) throw new Error('festival should net more');
  const row = (s) => [
    esc(s.name),
    n('worthIt', s, 'ledger.grossCents'),
    n('worthIt', s, 'ledger.costsCents'),
    n('worthIt', s, 'ledger.netCents', 'signed'),
    n('worthIt', s, 'ledger.minutes', 'duration'),
    `<strong>${n('worthIt', s, 'ledger.netPerHourCents')}</strong>`,
  ];
  const faq = [
    {
      q: 'Are craft fairs worth it?',
      a: `Some are and some are not, and the takings alone will not tell you which. Work out the net (sales minus materials, booth fee and travel) and divide by every hour the show took. In the example on this page the festival took in ${n('worthIt', FESTIVAL, 'ledger.grossCents')} and the Saturday market ${n('worthIt', MARKET, 'ledger.grossCents')}, but the market paid ${n('worthIt', MARKET, 'ledger.netPerHourCents')} an hour against the festival&rsquo;s ${n('worthIt', FESTIVAL, 'ledger.netPerHourCents')}.`,
    },
    {
      q: 'Can you make money at craft fairs?',
      a: 'Yes, once sales cover the booth fee, travel and materials. Below that point you are paying to be there. The break-even guide shows how to find that point before you book.',
    },
    {
      q: 'What hourly figure makes a show worth it?',
      a: 'That one is yours to pick: what you would accept for a day of your time. Craft Vendor Sales Tracker does not judge it for you; it gives you the per-hour figure for each show so you can compare shows with each other and with your own number.',
    },
    {
      q: 'Should I count setup and packing down?',
      a: 'Yes. Craft Vendor Sales Tracker asks for hours worked including setup and packing down, because those hours are part of the show. Leaving them out makes every show look better than it was.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> a show was worth it if what it paid per hour, after materials, booth fee and travel, is more than you would accept for that time. Busy shows are not automatically better: in the example below the festival nets more money, but the quiet market pays more per hour.`)}

    <h2>Two shows, compared the way Craft Vendor Sales Tracker compares them</h2>
    <p>Both vendors sell the same items, with materials at 30% of the price. The festival has a bigger booth fee, a longer drive, ${money(FESTIVAL.otherTravelCents)} of parking, and two long days.</p>
    ${table(['Show', 'Sales', 'All costs', 'Net', 'Hours', 'Per hour'], both.map(row))}
    <p>Ranked by what each paid per hour (Pro&rsquo;s season ranking does exactly this), the <strong>${n('rankByHour', both, '0', 'name')}</strong> comes first. The festival&rsquo;s extra ${money(val('worthIt', FESTIVAL, 'ledger.netCents') - val('worthIt', MARKET, 'ledger.netCents'))} of net cost an extra ${formatDuration(FESTIVAL.minutes - MARKET.minutes)} of your time.</p>
    ${EXAMPLE_NOTE}

    <h2>The working, show by show</h2>
    <h3>Saturday market</h3>
    ${working(MARKET, { breakEvenLine: false })}
    <h3>Two-day festival</h3>
    ${working(FESTIVAL, { breakEvenLine: false })}

    <h2>When the money is not the whole answer</h2>
    <p>A show that pays poorly per hour can still be worth doing for other reasons: new customers who find you later, wholesale or custom orders, or testing new items. Those are real, but they are guesses until they turn into sales, so it helps to know what the show cost you to find out. Once you have the per-hour figure, decide with it in front of you.</p>
${calculator(MARKET, 'Starts with the Saturday market. ')}`;
  return {
    dir,
    title: 'Is a craft fair worth it? Compare shows by profit per hour',
    description: 'Is a craft fair worth it? Work out what each show paid per hour after booth fee, travel and materials. A worked example where the busier show pays less.',
    h1: 'Is a craft fair worth it?',
    body,
    faq,
    linkText: 'Is a craft fair worth it?',
    blurb: 'why the busiest show is not always the best one',
  };
}

// ---- 2. Break even
const BE_TRAVEL = show({ miles: 40 });
const BE_FEES = [5000, 10000, 15000, 25000, 40000];
const BE_PCTS = [20, 30, 40];

function breakEvenPage() {
  const dir = `${BASE}${SLUGS.breakEven}/`;
  const ex = show({ boothFeeCents: 15000, miles: 40, materialsPct: 30, salesCents: 0, avgPriceCents: 2500, minutes: 480 });
  const rows = BE_FEES.map((fee) => [
    money(fee),
    ...BE_PCTS.map((p) => n('worthIt', { ...BE_TRAVEL, boothFeeCents: fee, materialsPct: p }, 'breakEvenSalesCents')),
  ]);
  const w = (f, fmt) => n('worthIt', ex, f, fmt);
  // The same show in the calculator's terms: its starting values, so the two can't disagree.
  const start = readBreakEven(Object.fromEntries(BREAK_EVEN_FIELDS.map(([name, , value]) => [name, value]))).values;
  const c = (f, fmt) => n('itemsToBreakEven', start, f, fmt);
  if (start.boothFeeCents !== ex.boothFeeCents || start.travelCents !== val('worthIt', ex, 'travelCents') || start.priceCents !== ex.avgPriceCents || start.priceCents - start.costCents !== val('worthIt', ex, 'itemMarginCents'))
    throw new Error('the calculator no longer starts with the worked example');
  const feePct = `${start.cardMilliPct / 1000}%`;
  // A cheap item, where the fixed part of the fee bites.
  const small = { ...start, priceCents: 500, costCents: 150 };
  const sm = (f, fmt) => n('itemsToBreakEven', small, f, fmt);
  const faq = [
    {
      q: 'How much do I need to sell at a craft fair to break even?',
      a: `Add the booth fee and travel, then divide by what each dollar of sales keeps after materials. With a ${money(ex.boothFeeCents)} booth, ${ex.miles} miles of driving and materials at ${ex.materialsPct}% of the price, that is ${w('breakEvenSalesCents')} in sales, or ${w('breakEvenItems', 'count')} items at ${money(ex.avgPriceCents)}.`,
    },
    {
      q: 'What is the break-even sales formula in dollars?',
      a: 'Break-even sales = fixed costs ÷ (1 − materials share). For a craft show the fixed costs are the booth fee and travel, and the materials share is what your items cost to make as a share of their price.',
    },
    {
      q: 'Do card fees change the break-even point?',
      a: `Yes, and most on cheap items, because the fixed part of the fee is the same on every sale. At ${feePct} + ${start.cardFixedCents}¢, a ${money(small.priceCents)} item that costs ${money(small.costCents)} to make loses ${sm('card.feeCents')} to the fee, and covering ${sm('fixedCostsCents')} takes ${sm('card.items', 'count')} card sales instead of ${sm('cash.items', 'count')} cash ones.`,
    },
    {
      q: 'Does Craft Vendor Sales Tracker show break-even during the show?',
      a: 'Yes, and it is free. While you sell, it shows how many more of your best-margin item would cover the booth fee, travel and the materials already sold, and switches to "Costs covered" once you are there.',
    },
    {
      q: 'Why does break-even ignore my hours?',
      a: 'Break-even is the point where the show stops costing you money. Paying yourself for your time comes on top: the per-hour figure is how you judge that part.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> break-even sales = (booth fee + travel) &divide; what each $1 of sales keeps after materials. A ${money(ex.boothFeeCents)} booth with ${ex.miles} miles of driving and 30% materials needs <strong>${w('breakEvenSalesCents')}</strong> in sales before the show makes you anything.`)}
${breakEvenCalculator()}

    <h2>Worked example</h2>
    <ol class="working">
      <li>Fixed costs: ${w('ledger.boothFeeCents')} booth fee + ${w('travelCents')} travel (${ex.miles} miles &times; ${ex.centsPerMile}&cent;) = ${w('fixedCostsCents')}.</li>
      <li>What each $1 of sales keeps: $1 &minus; ${ex.materialsPct}&cent; of materials = ${w('marginPerDollarCents', 'count')}&cent;.</li>
      <li>Break-even sales: ${w('fixedCostsCents')} &divide; ${w('marginPerDollarCents', 'count')}&cent;, rounded up to the next dollar = <strong>${w('breakEvenSalesCents')}</strong>.</li>
      <li>In items: at ${money(ex.avgPriceCents)} an item, each sale keeps ${money(ex.avgPriceCents)} less ${ex.materialsPct}% materials = ${w('itemMarginCents')}, so ${w('fixedCostsCents')} takes <strong>${w('breakEvenItems', 'count')}</strong> sales (rounded up, since half an item does not sell).</li>
      <li>With a card fee of ${feePct} + ${start.cardFixedCents}&cent;: the fee on a ${money(start.priceCents)} sale is ${c('card.feeCents')}, so each item keeps ${c('card.keepsCents')}, and it takes <strong>${c('card.items', 'count')}</strong> items, or ${c('card.salesCents')} in sales. That is what the calculator starts with.</li>
    </ol>
    <p>That rounding up is Craft Vendor Sales Tracker&rsquo;s own rule: its break-even count always rounds up, because you cannot sell part of an item, and rounding down would leave you short.</p>

    <h2>Break-even sales by booth fee</h2>
    <p>Before card fees, with ${BE_TRAVEL.miles} miles of driving at ${IRS}&cent; a mile (${n('worthIt', BE_TRAVEL, 'travelCents')}), and nothing else. Each column is a different materials share:</p>
    ${table(['Booth fee', ...BE_PCTS.map((p) => `${p}%`)], rows)}
    <p>Two things stand out. Each $100 on the booth fee needs more than $100 of extra sales, because part of every sale goes on materials. And the higher your materials share, the faster that gap grows.</p>
    <p class="small">Booth fees in the table are round numbers to show the arithmetic, not typical prices.</p>`;
  return {
    dir,
    title: 'Craft fair break-even calculator: how much to sell',
    description: 'Free craft fair break-even calculator. Booth fee, travel, average price, cost and card fee in; how many items you need to sell out. No sign-up, nothing saved.',
    h1: 'How much do you need to sell at a craft fair to break even?',
    body,
    faq,
    linkText: 'Craft fair break-even calculator',
    blurb: 'how many items it takes to cover the booth fee, travel and card fees',
  };
}

// ---- 3. Booth fee too much
const FEE_SHOW = show({ salesCents: 60000, miles: 60, materialsPct: 30, minutes: 540 });
const FEE_TARGETS = [1500, 2000, 2500, 3000];
const FEE_SALES = [40000, 60000, 90000];

function feePage() {
  const dir = `${BASE}${SLUGS.fee}/`;
  const at = (sales, target) => {
    const args = { show: { ...FEE_SHOW, salesCents: sales }, targetPerHourCents: target };
    return val('maxBoothFee', args, '') === null ? 'none' : n('maxBoothFee', args, '');
  };
  const rows = FEE_SALES.map((sales) => [money(sales), ...FEE_TARGETS.map((t) => at(sales, t))]);
  const ex = { show: FEE_SHOW, targetPerHourCents: 2000 };
  const exFee = val('maxBoothFee', ex, '');
  const check = show({ ...FEE_SHOW, boothFeeCents: exFee });
  const over = show({ ...FEE_SHOW, boothFeeCents: exFee + 5000 });
  const faq = [
    {
      q: 'How much is too much for a craft fair booth fee?',
      a: `A fee is too much when it pushes the show below the hourly figure you would accept. With ${money(FEE_SHOW.salesCents)} in expected sales, ${FEE_SHOW.miles} miles of driving, 30% materials and a ${formatDuration(FEE_SHOW.minutes)} day, the most you can pay and still clear ${money(ex.targetPerHourCents)} an hour is ${n('maxBoothFee', ex, '')}.`,
    },
    {
      q: 'How much does a booth cost at a craft fair?',
      a: 'It varies too much from show to show for one honest number, and we have not found a survey we trust. The useful question is the other way round: given what you expect to sell, how much can you pay? The table on this page answers that.',
    },
    {
      q: 'I organize a craft fair. How much should I charge vendors?',
      a: 'This page is written from the vendor&rsquo;s side, but the same table works for you: it shows what your fee leaves a vendor per hour at different levels of sales. A fee that leaves vendors a poor hourly rate is one they are unlikely to pay twice.',
    },
    {
      q: 'Should I pay a percentage of sales instead of a flat fee?',
      a: 'Some shows charge a share of sales on top of, or instead of, a flat fee. Craft Vendor Sales Tracker records the booth fee as one dollar figure per show, so add any percentage to it once you know your sales.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> work it backwards from what you expect to sell. With ${money(FEE_SHOW.salesCents)} in sales, ${FEE_SHOW.miles} miles of driving, 30% materials and a ${formatDuration(FEE_SHOW.minutes)} day, any booth fee above <strong>${n('maxBoothFee', ex, '')}</strong> leaves you less than ${money(ex.targetPerHourCents)} an hour.`)}

    <h2>The most you can pay, by sales and the hourly you want</h2>
    <p>Every column keeps ${FEE_SHOW.miles} miles of driving at ${IRS}&cent; a mile, materials at 30% of the price and a ${formatDuration(FEE_SHOW.minutes)} day, setup and pack-down included. &ldquo;None&rdquo; means even a free booth would not pay that much.</p>
    ${table(['Sales', ...FEE_TARGETS.map((t) => `$${t / 100}/hr`)], rows)}
    ${EXAMPLE_NOTE}

    <h2>Checking the answer</h2>
    <p>Each figure in the table is the highest fee at which Craft Vendor Sales Tracker&rsquo;s own settle-up still gives at least that hourly rate. For ${money(FEE_SHOW.salesCents)} in sales and ${money(ex.targetPerHourCents)} an hour:</p>
    ${working(check, { breakEvenLine: false })}
    <p>Pay ${money(5000)} more than that (${money(exFee + 5000)}) and the same day pays ${n('worthIt', over, 'ledger.netPerHourCents')} an hour.</p>

    <h2>Before you book</h2>
    <ul>
      <li>Use your own past sales at similar shows if you have them. Craft Vendor Sales Tracker keeps every show&rsquo;s result, so after one season you have your own numbers rather than a guess.</li>
      <li>Ask the organizer what they can share: past attendance, how many vendors, how many sell what you sell.</li>
      <li>Count the hours honestly, including the drive if it is long. A cheap booth three hours away can cost more per hour than an expensive one nearby.</li>
    </ul>
${calculator(check, 'Starts with the fee from the worked check. ')}`;
  return {
    dir,
    title: 'How much booth fee is too much for a craft fair?',
    description: 'How much can you pay for a craft fair booth? The most a booth fee can be at your expected sales and the hourly rate you want, worked out with Craft Vendor Sales Tracker’s math.',
    h1: 'How much is too much for a craft fair booth fee?',
    body,
    faq,
    linkText: 'How much booth fee is too much?',
    blurb: 'the most a booth can cost at the sales you expect',
  };
}

// ---- 4. Mileage
const MILES = [20, 50, 100, 200, 300];

function mileagePage() {
  const dir = `${BASE}${SLUGS.mileage}/`;
  const rows = MILES.map((m) => [
    String(m),
    n('worthIt', show({ miles: m }), 'travelCents'),
    ...IRS_RATE.earlier.map((r) => n('worthIt', show({ miles: m, centsPerMile: r.cents }), 'travelCents')),
  ]);
  const near = show({ name: 'Nearby show', salesCents: 50000, boothFeeCents: 10000, miles: 30, materialsPct: 30, minutes: 480 });
  const far = show({ name: 'Far show', salesCents: 50000, boothFeeCents: 10000, miles: 260, materialsPct: 30, minutes: 480 });
  const farTime = show({ ...far, name: 'Far show, drive counted', minutes: 480 + 240 });
  const faq = [
    {
      q: 'What is the IRS mileage rate for 2027?',
      a: `For business driving it is ${IRS_RATE.cents} cents a mile from ${IRS_RATE.from}. The IRS publishes it on its standard mileage rates page.`,
    },
    {
      q: 'Which rate do I use on my 2026 tax return?',
      a: 'The one for the day you drove, not the day you file: 72.5 cents a mile for January to June 2026, and 76 cents for July to December 2026.',
    },
    {
      q: 'How do I count mileage for a craft show?',
      a: 'Count the whole trip, there and back, and multiply by the rate. Add tolls and parking separately. Craft Vendor Sales Tracker has one travel line per show; put the total there and it comes out of the net with the booth fee.',
    },
    {
      q: 'Can I deduct mileage to craft shows on my taxes?',
      a: 'If selling is a business for you, driving to shows is usually a business expense, but the rules depend on your situation. This page is not tax advice; ask a tax professional. Pro&rsquo;s season CSV and PDF list each show&rsquo;s travel for whoever does your taxes.',
    },
    {
      q: 'Should I use the IRS rate or what I spent on gas?',
      a: 'For judging a show, the IRS rate is closer to what driving really costs, because it includes wear and depreciation as well as fuel. Gas alone makes a long drive look cheaper than it is.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> miles there and back &times; ${IRS_RATE.cents}&cent; (the IRS business rate from ${IRS_RATE.from}) is a fair cost for the drive. A 100-mile round trip is ${n('worthIt', show({ miles: 100 }), 'travelCents')} before tolls or parking, and it comes straight off the show&rsquo;s profit like the booth fee does.`)}

    <h2>What the drive costs</h2>
    <p>Round-trip miles at the IRS business rate (<a href="${IRS_RATE.url}">IRS standard mileage rates</a>). The 2026 columns are for your 2026 tax return:</p>
    ${table(['Miles, there and back', `${IRS_RATE.cents}&cent; (from ${IRS_RATE.from})`, ...IRS_RATE.earlier.map((r) => `${r.cents}&cent; (${r.dates})`)], rows)}

    <h2>What it does to the show</h2>
    <p>Two shows with the same sales (${money(near.salesCents)}) and the same ${money(near.boothFeeCents)} booth fee. One is ${near.miles} miles there and back, the other ${far.miles}.</p>
    ${table(['Show', 'Travel', 'Net', 'Per hour'], [near, far, farTime].map((s) => [esc(s.name), n('worthIt', s, 'travelCents'), n('worthIt', s, 'ledger.netCents', 'signed'), n('worthIt', s, 'ledger.netPerHourCents')]))}
    <p>The long drive costs ${money(val('worthIt', far, 'travelCents') - val('worthIt', near, 'travelCents'))} more in travel. Count the four hours behind the wheel as working time too and the per-hour figure falls again.</p>
    ${EXAMPLE_NOTE}

    <h2>The working for the far show</h2>
    ${working(far)}
${calculator(far, 'Starts with the far show. ')}`;
  return {
    dir,
    title: `Craft show mileage: the 2027 IRS rate (${IRS_RATE.cents}¢) and your profit`,
    description: `Craft show mileage at the 2027 IRS rate, ${IRS_RATE.cents}¢ a mile, and both 2026 rates. What the drive costs and how it changes a show's profit per hour.`,
    h1: 'Craft show mileage: what the drive really costs',
    body,
    faq,
    linkText: 'Craft show mileage',
    blurb: `the drive at the 2027 IRS rate of ${IRS_RATE.cents}¢ a mile`,
  };
}

// ---- 5. Profit per hour
function hourlyPage() {
  const dir = `${BASE}${SLUGS.hourly}/`;
  const base = show({ salesCents: 52000, boothFeeCents: 8500, miles: 50, materialsPct: 25 });
  const variants = [
    ['Selling hours only (10 to 4)', 360],
    ['Plus setup and pack-down', 360 + 150],
    ['Plus the drive', 360 + 150 + 80],
  ].map(([label, minutes]) => ({ label, s: { ...base, minutes } }));
  const faq = [
    {
      q: 'How much do craft fair vendors make an hour?',
      a: 'There is no honest average: it depends on the show, what you sell and what it costs you to make. Your own figure is easy to get: net (sales minus materials, booth fee and travel) times 60, divided by the minutes the show took.',
    },
    {
      q: 'What hours should I count?',
      a: 'Every hour the show took: setup, selling and packing down at least. Craft Vendor Sales Tracker asks for hours "including setup and packing down", because that is the time the show cost you. Count the drive too if it is long.',
    },
    {
      q: 'Is profit per hour the same as my hourly wage?',
      a: 'Not quite. It is what the show paid for the time at the show. The hours you spent making the stock are paid for separately, by your prices. If you want those counted, include your time in each item&rsquo;s cost.',
    },
    {
      q: 'Why rank shows by profit per hour instead of profit?',
      a: 'Because a show clearing $300 over two days pays less for your time than one clearing $200 in an afternoon. Pro ranks a season&rsquo;s shows this way for that reason.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> profit per hour = (sales &minus; materials &minus; booth fee &minus; travel) &times; 60 &divide; minutes worked. The same day below pays anywhere from ${n('worthIt', variants[2].s, 'ledger.netPerHourCents')} to ${n('worthIt', variants[0].s, 'ledger.netPerHourCents')} an hour depending on which hours you count.`)}

    <h2>One day, three ways to count the hours</h2>
    <p>${money(base.salesCents)} in sales, a ${money(base.boothFeeCents)} booth, ${base.miles} miles of driving and materials at ${base.materialsPct}%. The net is ${n('worthIt', base, 'ledger.netCents')} however you count; only the hours change.</p>
    ${table(['Hours counted', 'Time', 'Per hour'], variants.map(({ label, s }) => [label, n('worthIt', s, 'ledger.minutes', 'duration'), `<strong>${n('worthIt', s, 'ledger.netPerHourCents')}</strong>`]))}
    <p>Craft Vendor Sales Tracker asks for the middle one: hours worked including setup and packing down. It divides the net by minutes, not rounded hours, and rounds the answer to the cent.</p>
    ${EXAMPLE_NOTE}

    <h2>The working</h2>
    ${working(variants[1].s, { breakEvenLine: false })}

    <h2>What the figure is for</h2>
    <p>On its own, one show&rsquo;s per-hour figure tells you whether that day paid. Across a season it tells you which shows to book again: line them up by per hour, not by sales. The free version shows every show&rsquo;s figure; Pro lines them up for you and adds up the year.</p>
${calculator(variants[1].s, 'Starts with setup and pack-down counted. ')}`;
  return {
    dir,
    title: 'Craft fair profit per hour: how to work out what a show paid you',
    description: 'How to work out craft fair profit per hour: net after materials, booth fee and travel, divided by the hours the show took. Which hours to count, with a worked example.',
    h1: 'Craft fair profit per hour: what did the show pay you?',
    body,
    faq,
    linkText: 'Craft fair profit per hour',
    blurb: 'which hours to count, and why it changes the answer',
  };
}

// ---- 6. How much can you make
const MAKE_SALES = [20000, 40000, 60000, 80000, 120000, 160000];

function makePage() {
  const dir = `${BASE}${SLUGS.make}/`;
  const costs = show({ boothFeeCents: 10000, miles: 40, materialsPct: 30, minutes: 540 });
  const rows = MAKE_SALES.map((sales) => {
    const s = { ...costs, salesCents: sales };
    return [money(sales), n('worthIt', s, 'materialsCents'), n('worthIt', s, 'ledger.netCents', 'signed'), n('worthIt', s, 'ledger.netPerHourCents')];
  });
  const ex = { ...costs, salesCents: 80000 };
  const faq = [
    {
      q: 'How much money can you make at a craft fair?',
      a: `What you keep is sales minus materials, booth fee and travel. With a ${money(costs.boothFeeCents)} booth, ${costs.miles} miles of driving and 30% materials, ${money(ex.salesCents)} in sales leaves ${n('worthIt', ex, 'ledger.netCents')}, and ${money(MAKE_SALES[0])} leaves a loss. How much you will sell depends on the show and your work, so nobody can honestly promise a figure.`,
    },
    {
      q: 'How much do vendors make at craft fairs on average?',
      a: 'We have not found a survey of craft fair sales we would trust, so we do not quote an average. Your own past shows are the best guide: Craft Vendor Sales Tracker keeps each show&rsquo;s sales, costs and net, so after a few shows you have real numbers.',
    },
    {
      q: 'How can I make more money at craft fairs?',
      a: 'Look at the three levers in the sum: sell more, spend less on materials per sale, and pick shows whose booth fee and drive are small next to what you sell there. Ranking past shows by profit per hour shows which shows to drop.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> you keep sales minus materials, booth fee and travel. At ${money(ex.salesCents)} in sales, with a ${money(costs.boothFeeCents)} booth, ${costs.miles} miles of driving and 30% materials, that is <strong>${n('worthIt', ex, 'ledger.netCents')}</strong>, or ${n('worthIt', ex, 'ledger.netPerHourCents')} an hour over a ${formatDuration(costs.minutes)} day.`)}

    <h2>What you keep at different levels of sales</h2>
    <p>Same show, same costs: a ${money(costs.boothFeeCents)} booth, ${costs.miles} miles at ${IRS}&cent; (${n('worthIt', costs, 'travelCents')}), materials at 30% and ${formatDuration(costs.minutes)} including setup and pack-down. Only the sales change.</p>
    ${table(['Sales', 'Materials', 'Net', 'Per hour'], rows)}
    <p>The fixed costs (booth and travel, ${n('worthIt', costs, 'fixedCostsCents')}) are the same however the day goes, so the first ${n('worthIt', costs, 'breakEvenSalesCents')} of sales only pays for being there. After that, every extra dollar of sales keeps ${n('worthIt', costs, 'marginPerDollarCents', 'count')}&cent;.</p>
    ${EXAMPLE_NOTE}

    <h2>Why there is no average here</h2>
    <p>A single number for &ldquo;what vendors make&rdquo; would mix a church bazaar with a juried art festival, and $5 bookmarks with $300 pottery. Even where you find one quoted, it will not tell you what you will sell. Your own shows will: record two or three and you have a far better guide than any average.</p>

    <h2>The working at ${money(ex.salesCents)}</h2>
    ${working(ex)}
${calculator(ex)}`;
  return {
    dir,
    title: 'How much money can you make at a craft fair?',
    description: 'How much you can make at a craft fair: what you keep at each level of sales after materials, booth fee and travel. No made-up averages, just the arithmetic.',
    h1: 'How much money can you make at a craft fair?',
    body,
    faq,
    linkText: 'How much can you make at a craft fair?',
    blurb: 'what you keep at each level of sales',
  };
}

// ---- 7. Inventory
function stockPage() {
  const dir = `${BASE}${SLUGS.stock}/`;
  const ex = show({ boothFeeCents: 9000, miles: 40, materialsPct: 25, avgPriceCents: 1800, salesCents: 0 });
  const w = (f, fmt) => n('worthIt', ex, f, fmt);
  const products = [
    ['p1', 'Mugs', 24, 9, 2800],
    ['p2', 'Coasters (set)', 30, 22, 1500],
    ['p3', 'Ornaments', 60, 39, 1000],
  ];
  const stock = products.map(([productId, productName, qtyOut, qtyBack]) => ({ showId: 's', productId, productName, qtyOut, qtyBack }));
  const sold = { p1: 15, p2: 8, p3: 19 };
  const sales = products.map(([productId, productName, , , price]) => ({
    id: `x-${productId}`, showId: 's', productId, productName, qty: sold[productId], unitPriceCents: price, unitCostCents: 0, method: 'cash',
  }));
  const prices = products.map(([id, , , , price]) => [id, price]);
  const rec = { stock, sales, prices };
  const r = (path, fmt = 'count') => n('reconcileStock', rec, path, fmt);
  const rows = products.map((p, i) => [esc(p[1]), r(`lines.${i}.qtyOut`), r(`lines.${i}.qtyBack`), r(`lines.${i}.expectedSold`), r(`lines.${i}.recordedSold`), r(`lines.${i}.varianceUnits`)]);
  const faq = [
    {
      q: 'How much inventory should I bring to a craft show?',
      a: `At the very least, enough to break even: with a ${money(ex.boothFeeCents)} booth, ${ex.miles} miles of driving, items at ${money(ex.avgPriceCents)} and materials at 25%, that is ${w('breakEvenItems', 'count')} items, and you want plenty more than that on the table. Past that, the best guide is what sold at your last shows: count stock out and back in, and note what sold out.`,
    },
    {
      q: 'Is there a rule like "bring 10 times the booth fee"?',
      a: 'You will see rules like that quoted, but we have not found one based on real data, so we do not repeat it. Break-even gives you a hard floor from your own numbers, and your count-back from past shows gives you the rest.',
    },
    {
      q: 'How do I keep track of inventory at a craft show?',
      a: 'Count each item out in the morning, record each sale, and count back in at the end. Out minus back is what left the table; compare it with what you recorded. Craft Vendor Sales Tracker does this for free with its pack list and count-back.',
    },
    {
      q: 'What if the count does not match my sales?',
      a: 'Then either a sale was not recorded or something was miscounted, and the numbers cannot tell you which. Craft Vendor Sales Tracker reports the gap and its value at full price, and leaves the guessing to you.',
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> bring well over your break-even count, and let your own count-back from past shows set the rest. With a ${money(ex.boothFeeCents)} booth and ${ex.miles} miles of driving, ${money(ex.avgPriceCents)} items with 25% materials need <strong>${w('breakEvenItems', 'count')}</strong> sales just to cover costs.`)}

    <h2>The floor: your break-even count</h2>
    <ol class="working">
      <li>Booth fee and travel: ${w('ledger.boothFeeCents')} + ${w('travelCents')} = ${w('fixedCostsCents')}.</li>
      <li>Each ${money(ex.avgPriceCents)} sale keeps ${money(ex.avgPriceCents)} less 25% materials = ${w('itemMarginCents')}.</li>
      <li>${w('fixedCostsCents')} &divide; ${w('itemMarginCents')}, rounded up = <strong>${w('breakEvenItems', 'count')} items</strong>.</li>
    </ol>
    <p>If you would not expect to sell that many, the show will not pay for itself however much you bring. If you expect to sell it easily, the question becomes how much more.</p>

    <h2>The rest: count out, count back</h2>
    <p>The only honest answer to &ldquo;how much more&rdquo; comes from your own shows. An example count at the end of a show:</p>
    ${table(['Item', 'Out', 'Back', 'Left the table', 'Sales recorded', 'Gap'], rows)}
    <p>${r('unaccountedUnits')} ornaments left the table with no sale recorded, worth up to ${r('unaccountedValueCents', 'cents')} at full price. Craft Vendor Sales Tracker calls this &ldquo;short&rdquo; and stops there: it might be a missed sale or a miscount.</p>
    <p>For next time, the count says the mugs went fastest (${r('lines.0.recordedSold')} of ${r('lines.0.qtyOut')}) and plenty of ornaments came home. That is the evidence to pack by.</p>
    ${EXAMPLE_NOTE}
${calculator({ ...ex, salesCents: 0 }, `Starts with ${money(ex.avgPriceCents)} items and no sales yet. `)}`;
  return {
    dir,
    title: 'How much inventory to bring to a craft show',
    description: 'How much inventory to bring to a craft show: start from the items it takes to break even, then pack by your own count-back. A worked example, no made-up rules.',
    h1: 'How much inventory should you bring to a craft show?',
    body,
    faq,
    linkText: 'How much inventory to bring',
    blurb: 'start from break-even, then pack by your own counts',
  };
}

// ---- 8. Tracking sales
function trackPage() {
  const dir = `${BASE}${SLUGS.track}/`;
  const s = { id: 's', name: 'Holiday market', startsOn: '2026-12-05', endsOn: '2026-12-05', boothFeeCents: 6000, travelCents: 2500, minutes: 420 };
  const sale = (id, productId, productName, qty, unitPriceCents, unitCostCents, method) => ({ id, showId: 's', productId, productName, qty, unitPriceCents, unitCostCents, method });
  const sales = [
    sale('1', 'mug', 'Mug', 2, 2800, 700, 'card'),
    sale('2', 'card', 'Card', 3, 500, 80, 'cash'),
    sale('3', 'mug', 'Mug', 1, 2800, 700, 'cash'),
    sale('4', 'orn', 'Ornament', 4, 1000, 250, 'card'),
    sale('5', 'card', 'Card', 2, 500, 80, 'other'),
    sale('6', 'orn', 'Ornament', 2, 1000, 250, 'cash'),
  ];
  const args = { show: s, sales };
  const L = (f, fmt = 'cents') => n('settleShow', args, f, fmt);
  const ledger = settleShow(s, sales);
  const prodRows = ledger.byProduct.map((p, i) => [esc(p.productName), L(`byProduct.${i}.qty`, 'count'), L(`byProduct.${i}.grossCents`), L(`byProduct.${i}.marginCents`)]);
  const faq = [
    {
      q: 'How do I keep track of sales at a craft show?',
      a: 'Write down, or tap, every sale as it happens: what sold, how many, the price and how it was paid. At the end of the day add it up by payment method (to check the cash box) and by item (to see what sold). Then take off materials, booth fee and travel for the net.',
    },
    {
      q: 'Is there a free craft fair sales tracker?',
      a: 'Craft Vendor Sales Tracker is free to download and the selling, the per-show result and a CSV of everything are free, with no account. A paper sheet with columns for item, quantity, price and payment works too.',
    },
    {
      q: 'Do I need a card reader to track sales?',
      a: 'No. A card reader records its own card payments, but not your cash ones, and it does not know your booth fee or materials. Craft Vendor Sales Tracker records every sale, whatever the payment, and does not take payments itself.',
    },
    {
      q: 'Why record cash and card separately?',
      a: `So you can check the cash box at the end of the day. In the example on this page, cash sales came to ${L('byMethod.cash')}: that, plus your starting change, is what the box should hold.`,
    },
  ];
  const body = `
${answer(`<strong>Short answer:</strong> record every sale as it happens (item, quantity, price, cash or card), then total it two ways: by payment method to check the cash box, and by item to see what earned. Take off materials, booth fee and travel and you have the show&rsquo;s result.`)}

    <h2>A small day, recorded sale by sale</h2>
    <p>Six sales at a holiday market (a made-up example). This is what a sales log needs, on paper or in an app:</p>
    ${table(['#', 'Item', 'Qty', 'Price', 'Paid by'], sales.map((x) => [x.id, esc(x.productName), String(x.qty), money(x.unitPriceCents), x.method]))}

    <h2>Total 1: by payment method</h2>
    ${table(['Cash', 'Card', 'Other', 'All'], [[L('byMethod.cash'), L('byMethod.card'), L('byMethod.other'), L('grossCents')]])}
    <p>The cash box should hold ${L('byMethod.cash')} more than the change you started with. If it does not, you know at the table, not a week later.</p>

    <h2>Total 2: by item, best margin first</h2>
    ${table(['Item', 'Sold', 'Taken', 'After materials'], prodRows)}

    <h2>The show&rsquo;s result</h2>
    <ol class="working">
      <li>Taken: ${L('grossCents')} from ${L('unitsSold', 'count')} items over ${L('saleCount', 'count')} sales.</li>
      <li>Less materials (each item&rsquo;s cost, frozen when it sold): ${L('cogsCents')}.</li>
      <li>Less booth fee ${L('boothFeeCents')} and travel ${L('travelCents')}.</li>
      <li>Net: <strong>${L('netCents', 'signed')}</strong>, or ${L('netPerHourCents')} an hour over ${L('minutes', 'duration')}.</li>
    </ol>

    <h2>Paper or app?</h2>
    <p>A paper sheet with those five columns works, and costs nothing. Its weak spots are the busy moments, when sales go unwritten, and the adding up afterwards. Craft Vendor Sales Tracker makes each sale one tap, keeps the running totals as you go, and does the result when you pack up, with no signal needed.</p>
${calculator(show({ salesCents: ledger.grossCents, boothFeeCents: s.boothFeeCents, otherTravelCents: s.travelCents, miles: 0, materialsPct: 25, minutes: s.minutes }), 'Starts with this day&rsquo;s totals; materials on these items were 25% of the price. ')}`;
  return {
    dir,
    title: 'How to track sales at a craft fair (free sales log method)',
    description: 'How to track sales at a craft fair or craft show: what to record for each sale, how to total it by cash and card, and how to get the show’s profit. Worked example.',
    h1: 'How to track sales at a craft fair',
    body,
    faq,
    linkText: 'How to track sales at a craft fair',
    blurb: 'what to record for each sale, and how to total it',
  };
}

/** Hub first, then the guides in the order the hub lists them. */
const BUILDERS = [worthPage, breakEvenPage, feePage, hourlyPage, mileagePage, makePage, stockPage, trackPage];
// Every page's "More guides" list needs every page's link text, so allPages() builds twice.
let PAGES = [];

export function allPages() {
  // First pass gives every page its metadata; second pass renders with the full link list.
  const built = BUILDERS.map((b) => b());
  PAGES = [{ dir: BASE, linkText: 'Was this show worth it? (calculator)' }, ...built.map(({ dir, linkText, blurb }) => ({ dir, linkText, blurb }))];
  const pages = [hub(), ...BUILDERS.map((b) => b())];
  return pages.map((p) => ({ ...p, html: page(p) }));
}

/** The app's domain files as the browser loads them: types stripped, `.ts` imports pointed at `.js`. */
export function browserDomain() {
  const out = {};
  for (const f of ['money', 'time', 'ledger']) {
    const ts = readFileSync(new URL(`scripts/booth-log/${f}.ts`, ROOT), 'utf8');
    out[f] = `// Booth Log src/domain/${f}.ts with type annotations stripped by\n// scripts/booth-log-guides.mjs. Do not edit; edit the app and re-run it.\n${stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'")}`;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pages = allPages();
  for (const { dir, html } of pages) {
    for (const needle of ['<!--', 'MAINTAINER', 'not published', 'undefined', 'NaN', 'Infinity']) {
      if (html.includes(needle)) throw new Error(`${dir}: found ${JSON.stringify(needle)} in output`);
    }
    mkdirSync(new URL(dir, ROOT), { recursive: true });
    writeFileSync(new URL(`${dir}index.html`, ROOT), html);
  }
  mkdirSync(new URL('assets/booth-log/guides/domain/', ROOT), { recursive: true });
  for (const [f, js] of Object.entries(browserDomain())) writeFileSync(new URL(`assets/booth-log/guides/domain/${f}.js`, ROOT), js);
  console.log(`booth-log/guides/  ${pages.length} pages (hub + ${pages.length - 1} guides)`);
}

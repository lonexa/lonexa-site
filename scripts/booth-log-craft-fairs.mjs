/**
 * Generates the Kentucky craft fairs page and its deadlines calendar:
 *
 *   booth-log/craft-fairs/kentucky/index.html      the table, sortable, with a
 *                                                  "deadlines in the next 60 days" box
 *   booth-log/craft-fairs/kentucky/deadlines.ics   every upcoming deadline and opening date
 *
 * Run it, then build.mjs (sitemap + the Play-link referrer check), then the test:
 *
 *   node scripts/booth-log-craft-fairs.mjs && node build.mjs && node --test scripts/booth-log-craft-fairs.test.mjs
 *
 * **Every fair comes from data/craft-fairs-kentucky-2027.json**, and every row
 * there was read on the organizer's own page (or the organizer's own
 * application form) on its `checked` date. Never add a row you have not read on
 * such a page. When an organizer has not posted 2027 details, the row says
 * "expected", carries the 2026 figure forward, and its note says so.
 *
 * Monthly refresh: re-check every URL (node scripts/booth-log-craft-fairs-urls.mjs
 * prints each one's HTTP status), update any row whose organizer has posted 2027
 * details (change its kind from "expected" to "confirmed"), bump `checked`, and
 * re-run this. The 60-day box is drawn at build time from `checked` and redrawn
 * in the browser from today's date, so it stays right between refreshes.
 *
 * The break-even figures are worked out by Booth Log's own code (the same
 * assets/booth-log/guides/show.js the guides use).
 *
 * Like the other generators, this only creates and overwrites files.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { formatCents, worthIt } from '../assets/booth-log/guides/show.js';

const ROOT = new URL('../', import.meta.url);
export const DATA = JSON.parse(readFileSync(new URL('data/craft-fairs-kentucky-2027.json', ROOT), 'utf8'));
export const DIR = 'booth-log/craft-fairs/kentucky/';
export const WINDOW_DAYS = 60;

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.boothlog';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

/**
 * Maker Cost's Play link for the "Pricing your items" block: the utm_* query
 * Justin asked for (campaign craft-fairs-kentucky), plus the install referrer
 * build.mjs requires on every Play link (campaign named after this page).
 */
const MAKER_COST_PLAY =
  'https://play.google.com/store/apps/details?id=ai.lonexa.makercost&amp;utm_source=lonexa.ai&amp;utm_medium=web&amp;utm_campaign=craft-fairs-kentucky' +
  playHref(DIR).replace(/^.*?(&amp;referrer=)/, '$1');

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const typo = (s) => esc(s).replace(/'/g, '&rsquo;');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = MONTHS.map((m) => m.slice(0, 3));
/** "2026-12-14" → "14 December 2026" (the site's date style). */
export const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** "2027-01-20" → "Jan 20" */
const shortDate = (iso) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${SHORT[m - 1]} ${d}`;
};
const addDays = (iso, n) => {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** Deadline kinds in the order the table puts them when sorted by deadline. */
export const DEADLINE_ORDER = ['confirmed', 'expected', 'rolling', 'none', 'not-posted', 'closed'];

/** The sort key for "deadline": dated deadlines by date, then the rest by kind. */
export function deadlineKey(f, today = DATA.checked) {
  const d = f.deadline;
  if (d.kind === 'closed' || (d.date && d.date < today)) return `9-${d.date || ''}`;
  if (d.date) return `0-${d.date}`;
  return `${DEADLINE_ORDER.indexOf(d.kind)}-`;
}
/** The lowest dollar figure in the booth fee text, for sorting by fee (no figure sorts last). */
export function feeKey(f) {
  const m = f.booth_fee.match(/\$([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : 1e9;
}

export function sorted(fairs, today = DATA.checked) {
  return [...fairs].sort((a, b) => deadlineKey(a, today).localeCompare(deadlineKey(b, today)) || a.dates.start.localeCompare(b.dates.start));
}

/** What falls in the next WINDOW_DAYS days from `today`: deadlines and openings. */
export function upcoming(fairs, today = DATA.checked) {
  const end = addDays(today, WINDOW_DAYS);
  const inWindow = (iso) => iso && iso >= today && iso <= end;
  const deadlines = fairs
    .filter((f) => ['confirmed', 'expected'].includes(f.deadline.kind) && inWindow(f.deadline.date))
    .sort((a, b) => a.deadline.date.localeCompare(b.deadline.date));
  const openings = fairs
    .filter((f) => ['confirmed', 'expected'].includes(f.opens.kind) && inWindow(f.opens.date))
    .sort((a, b) => a.opens.date.localeCompare(b.opens.date));
  return { end, deadlines, openings };
}

const JURIED = { yes: 'Yes', no: 'No', screened: 'Screened', 'not stated': 'Not stated' };
const isExpected = (kind) => kind === 'expected';
const cell = (text, kind) => (isExpected(kind) ? `<span class="exp">${typo(text)}</span>` : typo(text));
const place = (f) => `${typo(f.city)}, ${f.state}${f.drive ? ` <span class="drive">(${typo(f.drive)})</span>` : ''}`;

function row(f) {
  const sources = f.sources.map((u, i) => `<a href="${esc(u)}">${i === 0 ? 'organizer page' : `source ${i + 1}`}</a>`).join(', ');
  return `        <tr id="${f.id}" data-deadline="${deadlineKey(f)}" data-date="${f.dates.start}" data-name="${esc(f.name.toLowerCase())}" data-fee="${feeKey(f)}" data-state="${f.state}">
          <td class="fair" data-label="Fair"><a href="${esc(f.url)}">${typo(f.name)}</a><span class="where">${place(f)}</span>
            <details><summary>Details and sources</summary><p>${typo(f.note)}</p><p class="small">Organizer: ${typo(f.organizer)}. Read on: ${sources}.</p></details></td>
          <td data-label="2027 dates">${cell(f.dates.text, f.dates.kind)}</td>
          <td data-label="Booth fee">${typo(f.booth_fee)}</td>
          <td data-label="Applications open">${cell(f.opens.text, f.opens.kind)}</td>
          <td data-label="Deadline" class="dl dl-${f.deadline.kind}">${cell(f.deadline.text, f.deadline.kind)}</td>
          <td data-label="Juried">${JURIED[f.juried]}</td>
          <td data-label="Attendance">${f.attendance ? typo(f.attendance) : '&ndash;'}</td>
          <td data-label="Checked"><time datetime="${f.checked}">${shortDate(f.checked)}</time></td>
        </tr>`;
}

function upcomingBox(today) {
  const { end, deadlines, openings } = upcoming(DATA.fairs, today);
  const li = (f, iso, kind) =>
    `        <li><strong>${shortDate(iso)}</strong>: <a href="#${f.id}">${typo(f.name)}</a> (${typo(f.city)}, ${f.state})${isExpected(kind) ? ' <span class="exp">expected</span>' : ''}</li>`;
  return `
    <div class="safety upcoming" id="upcoming">
      <h2 class="upcoming-h">Deadlines in the next 60 days</h2>
      <p class="small" id="upcoming-asof">From ${longDate(today)} to ${longDate(end)}.</p>
      <ul id="upcoming-deadlines">
${deadlines.length ? deadlines.map((f) => li(f, f.deadline.date, f.deadline.kind)).join('\n') : '        <li>None in this window.</li>'}
      </ul>
      <p><strong>Applications opening in the same window</strong></p>
      <ul id="upcoming-openings">
${openings.length ? openings.map((f) => li(f, f.opens.date, f.opens.kind)).join('\n') : '        <li>None in this window.</li>'}
      </ul>
      <p class="small"><a href="/${DIR}deadlines.ics" download>Add every deadline to your calendar (.ics)</a>. Works with Google Calendar, Apple Calendar and Outlook.</p>
    </div>`;
}

/** Break-even sales for a booth fee alone (no travel), at 30% materials, by Booth Log's own code. */
const breakEven = (feeDollars) =>
  worthIt({ boothFeeCents: feeDollars * 100, miles: 0, centsPerMile: 0, otherTravelCents: 0, materialsPct: 30, minutes: 480, salesCents: 0, avgPriceCents: 0 }).breakEvenSalesCents;
export const BREAK_EVEN_EXAMPLES = [
  { fee: 150, fair: 'hyde-park-square' },
  { fee: 410, fair: 'woodland-art-fair' },
  { fee: 625, fair: 'st-james-court' },
].map((e) => ({ ...e, salesCents: breakEven(e.fee) }));

const faq = [
  {
    q: 'When do Kentucky craft fair applications open for 2027?',
    a: 'Most open in January and close between February and May for spring and summer shows: Summerfair closes Feb 6, Woodland Art Fair usually runs Jan 1 to Mar 31, and St. James Court usually runs Jan 1 to May 1. Fall and holiday markets often open in spring and close in summer. The table above is sorted by deadline.',
  },
  {
    q: 'What does "expected" mean in the table?',
    a: 'The organizer had not posted 2027 details when we checked, so the row moves the 2026 fair to the same weekend in 2027 and keeps the 2026 deadline’s calendar date. Treat it as a reminder to check the organizer’s page, not a promise.',
  },
  {
    q: 'How much is a booth at a Kentucky craft fair?',
    a: 'On this list, from $20 a month at a small local market to $625 or more at St. James Court, plus application or jury fees of $15 to $40 at juried shows. Several Kentucky shows add 6% sales tax to the booth fee.',
  },
  {
    q: 'Is a big attendance number worth a bigger booth fee?',
    a: 'Not on its own. Attendance is the organizer’s own figure and it is not sales. What matters is whether your sales cover the fee, travel and materials and leave an hourly rate you would accept.',
  },
];

const faqJsonLd = () =>
  JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
    null,
    2,
  ).replace(/</g, '\\u003c');

/** The few fields the browser needs to redraw the 60-day box with today's date. */
const clientData = () =>
  JSON.stringify(
    DATA.fairs.map((f) => ({ id: f.id, name: f.name, city: f.city, state: f.state, deadline: f.deadline, opens: f.opens })),
  ).replace(/</g, '\\u003c');

export function renderPage() {
  const today = DATA.checked;
  const fairs = sorted(DATA.fairs, today);
  const ky = DATA.fairs.filter((f) => f.state === 'KY').length;
  const near = DATA.fairs.length - ky;
  const confirmed = DATA.fairs.filter((f) => f.dates.kind === 'confirmed').length;
  const title = 'Craft fairs in Kentucky 2027: dates, booth fees and vendor deadlines';
  const description = `Kentucky craft shows 2027 schedule for vendors: ${DATA.fairs.length} fairs with dates, booth fees, when vendor applications open and close, and a deadlines calendar. Checked on each organizer’s page.`;
  const be = (i) => {
    const e = BREAK_EVEN_EXAMPLES[i];
    const f = DATA.fairs.find((x) => x.id === e.fair);
    return `<span class="num" data-breakeven="${e.fee}">${formatCents(e.salesCents)}</span> for a $${e.fee} booth (${typo(f.name)})`;
  };
  const notIncluded = DATA.not_included.map((n) => `      <li><strong>${typo(n.name)}</strong>: ${typo(n.why)}</li>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="scripts/booth-log-craft-fairs.mjs from data/craft-fairs-kentucky-2027.json (checked ${today})">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://lonexa.ai/${DIR}">

<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://lonexa.ai/${DIR}">
<meta property="og:image" content="https://lonexa.ai/assets/booth-log/1-paid-per-hour.png">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<link rel="alternate" type="text/calendar" title="Kentucky craft fair deadlines 2027" href="/${DIR}deadlines.ics">

<script type="application/ld+json">
${faqJsonLd()}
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
  <div class="doc-inner fairs-page">
    <a class="backlink" href="/booth-log/guides/">&larr; All craft fair guides</a>
    <h1>Craft fairs in Kentucky 2027: dates, booth fees and vendor deadlines</h1>

    <p class="lede">${DATA.fairs.length} shows for vendors: ${ky} in Kentucky and ${near} within about two hours in Ohio, Indiana and Tennessee. We read every row on the organizer&rsquo;s own page on ${longDate(today)}. ${confirmed} have posted 2027 dates; for the rest, the row says <span class="exp">expected</span> and uses the 2026 pattern.</p>
${upcomingBox(today)}

    <h2 id="fairs">Every fair, by deadline</h2>
    <p>Tap a column name to sort. Each fair&rsquo;s name goes to the organizer&rsquo;s page; &ldquo;Details and sources&rdquo; says where each figure came from. Booth fees are the organizer&rsquo;s own, before any sales tax unless shown.</p>
    <div class="fair-sort">
      <label for="fair-sort-by">Sort by</label>
      <select id="fair-sort-by">
        <option value="deadline">Deadline</option>
        <option value="date">2027 dates</option>
        <option value="fee">Booth fee (low to high)</option>
        <option value="name">Name</option>
      </select>
      <label class="ky-only"><input type="checkbox" id="fair-ky-only"> Kentucky only</label>
    </div>
    <div class="table-wrap"><table class="fairs" id="fair-table">
      <thead><tr>
        <th scope="col"><button type="button" data-sort="name">Fair</button></th>
        <th scope="col"><button type="button" data-sort="date">2027 dates</button></th>
        <th scope="col"><button type="button" data-sort="fee">Booth fee</button></th>
        <th scope="col">Applications open</th>
        <th scope="col" aria-sort="ascending"><button type="button" data-sort="deadline">Deadline</button></th>
        <th scope="col">Juried</th>
        <th scope="col">Attendance</th>
        <th scope="col">Checked</th>
      </tr></thead>
      <tbody>
${fairs.map(row).join('\n')}
      </tbody>
    </table></div>
    <p class="small">&ldquo;Screened&rdquo;: the organizer reviews photos or applications but does not call it a jury. &ldquo;Not stated&rdquo;: the organizer&rsquo;s page does not say. Attendance is shown only where the organizer states a number. Drive times are rough.</p>

    <h2 id="break-even">Before you pay a booth fee</h2>
    <p>A bigger show is not automatically a better one. A booth pays off only if your sales cover the fee, the drive and what the items cost you to make, and then leave an hourly rate you would accept. If materials are 30% of your prices, the sales needed just to cover the booth fee, before any travel or pay for your time, are ${be(0)}, ${be(1)} and ${be(2)}.</p>
    <p>Two guides do the rest of the sum: <a href="/booth-log/guides/craft-fair-break-even/">the craft fair break-even calculator</a> adds travel and card fees and gives the number of items you need to sell, and <a href="/booth-log/guides/how-much-booth-fee-is-too-much/">how much booth fee is too much</a> works backwards from the sales you expect to the most you can pay. Attendance figures are the organizer&rsquo;s and are not sales.</p>

    <h2 id="pricing">Pricing your items before the fair?</h2>
    <p><a href="/maker-cost/">Craft Cost Pricing Calculator</a> is our Android app for pricing handmade items: it works out what one finished piece costs you from what you paid for each pack of materials plus your time, and suggests a price at your markup. It is free to install, and a one-time US$6.99 Pro purchase shows what you keep after fees, with US Etsy and Square fee rates built in and &ldquo;My own fees&rdquo; for any other marketplace. <a href="${MAKER_COST_PLAY}">Get Craft Cost Pricing Calculator on Google Play</a>.</p>

    <h2>How this list was made</h2>
    <ul>
      <li>Every fair was read on its organizer&rsquo;s own site or application form (Eventeny, Jotform or ZAPP pages set up by the organizer) on the &ldquo;Checked&rdquo; date. We do not copy figures from listing sites; the one exception is EntryThingy&rsquo;s copy of an organizer&rsquo;s own ZAPP call, used for the Tennessee Craft Fair and the Hyde Park Square Art Show, and their rows say so.</li>
      <li>&ldquo;Expected&rdquo; means the organizer had not posted 2027 details. We moved the 2026 fair to the same weekend in 2027 and kept the 2026 deadline date and fee. Check before you apply.</li>
      <li>We re-check the list every month and change a row from expected to confirmed when the organizer posts 2027 details.</li>
      <li>Organizers: if something here is wrong or your fair should be on it, the address is on our <a href="/">home page</a>.</li>
    </ul>
    <p><strong>Looked for but not listed</strong></p>
    <ul>
${notIncluded}
    </ul>

    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${typo(q)}</h3>\n    <p>${typo(a)}</p>`).join('\n')}

    <h2>Keep score at every show</h2>
    <p>
      <a href="/booth-log/">Craft Vendor Sales Tracker</a> is our Android app for craft show and market vendors. Add your
      products once with a price and what each costs to make, tap each sale (cash, card or other), and when you pack
      up, type the booth fee, travel and hours. It shows the net and the net per hour line by line, so by the end of
      the season you know which of these fairs was worth its booth fee.
    </p>
    <p>
      Free to download, with no account, no ads and no signal needed; your records stay on your phone. Free covers
      selling, the pack list and count-back, every show&rsquo;s full result with its net per hour, and a CSV of
      everything. <strong>Pro is a one-time US$12.99 purchase</strong>, not a subscription, that ranks
      every show by what it paid per hour, adds up the season, and makes a season CSV and PDF for your accountant.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(DIR)}">Get Craft Vendor Sales Tracker on Google Play &rarr;</a>
    </p>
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

<script type="application/json" id="fair-data">${clientData()}</script>
<script type="module" src="/assets/booth-log/craft-fairs.js"></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- calendar

const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** RFC 5545 line folding: at most 75 octets a line, continuation lines start with a space. */
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    const limit = out.length ? 74 : 75;
    if (Buffer.byteLength(cur + ch) > limit) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const compact = (iso) => iso.replace(/-/g, '');

/** Every deadline and opening date on or after `checked`, one all-day event each. */
export function calendarEvents() {
  const ev = [];
  for (const f of DATA.fairs) {
    for (const [what, part] of [['deadline', f.deadline], ['opens', f.opens]]) {
      if (!part.date || !['confirmed', 'expected'].includes(part.kind) || part.date < DATA.checked) continue;
      const exp = part.kind === 'expected';
      ev.push({
        uid: `${f.id}-${what}-2027@lonexa.ai`,
        date: part.date,
        summary: `${what === 'deadline' ? 'Application deadline' : 'Applications open'}: ${f.name}${exp ? ' (expected)' : ''}`,
        description: [
          `${f.name}, ${f.city}, ${f.state}. 2027 dates: ${f.dates.text}. Booth fee: ${f.booth_fee}.`,
          exp ? 'Expected from the 2026 pattern: check the organizer’s page before relying on it.' : 'Posted by the organizer.',
          `Checked ${f.checked}. List: https://lonexa.ai/${DIR}#${f.id}`,
        ].join('\n'),
        url: f.url,
      });
    }
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}

export function renderIcs() {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lonexa LLC//Booth Log craft fair deadlines//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Kentucky craft fair deadlines 2027',
    `X-WR-CALDESC:${icsText(`Vendor application deadlines and opening dates for ${DATA.fairs.length} Kentucky-area craft fairs. From https://lonexa.ai/${DIR}`)}`,
  ];
  for (const e of calendarEvents()) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${compact(DATA.checked)}T000000Z`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`,
      `SUMMARY:${icsText(e.summary)}`,
      `DESCRIPTION:${icsText(e.description)}`,
      `URL:${e.url}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- write

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(new URL(DIR, ROOT), { recursive: true });
  writeFileSync(new URL(`${DIR}index.html`, ROOT), renderPage());
  writeFileSync(new URL(`${DIR}deadlines.ics`, ROOT), renderIcs());
  const { deadlines, openings } = upcoming(DATA.fairs);
  console.log(`${DIR}: ${DATA.fairs.length} fairs, ${calendarEvents().length} calendar events, ${deadlines.length} deadlines and ${openings.length} openings in the next ${WINDOW_DAYS} days`);
}

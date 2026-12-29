/**
 * Generates the Kentucky Swimming championship-cuts pages:
 *
 *   cut-chaser/times/kentucky/                   the hub: what the state cuts are, the
 *                                                qualifying windows, every age group at a glance
 *   cut-chaser/times/kentucky/<age-group>/       one page per age group (10 & under, 11-12,
 *                                                13-14, senior), girls and boys, SCY, LCM and SCM
 *
 * Run it, then build.mjs (sitemap + the Play-link referrer check), then the test:
 *
 *   node scripts/cut-chaser-kentucky.mjs && node build.mjs && node --test scripts/cut-chaser-kentucky.test.mjs
 *
 * **No time on these pages is typed by hand.** Every Kentucky cut comes from
 * data/cut-chaser/kentucky-2026-27.csv, which is the text layer of Kentucky
 * Swimming's own "2026-2027 SCY-SCM-LCM Championship Meet Qualifying Times" PDF
 * (revised 13 Aug 2026), kept verbatim in data/cut-chaser/kentucky-2026-27-pdf.txt.
 * Every USA Swimming cut quoted for comparison comes from
 * data/cut-chaser/standards-citations.csv (Cut Chaser's own table), and the
 * comparison itself is worked out by Cut Chaser's own time.ts and cuts.ts.
 *
 * Every number on a page is wrapped in a span saying where it came from
 * (data-ky, data-us, data-kygap, data-kylevel). The test re-derives each one
 * from the stored source and fails if any differs, if any time-shaped number
 * is not wrapped, or if the CSV and the PDF text disagree.
 *
 * When Kentucky Swimming posts a new season's sheet: save the PDF's text layer
 * over the .txt, rebuild the CSV from it (the test says exactly which rows
 * differ), update data/cut-chaser-kentucky.json (URL, sha256, dates, checked),
 * and re-run this.
 *
 * Like the other generators, this only creates and overwrites files.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { formatGap, formatTime, parseTime } from './cut-chaser/time.ts';
import { formatDate } from './cut-chaser/age.ts';
import { compareEvents, eventLabel, GENDER_LABEL } from './cut-chaser/events.ts';
import { standing } from './cut-chaser/cuts.ts';

const ROOT = new URL('../', import.meta.url);
export const DATA = JSON.parse(readFileSync(new URL('data/cut-chaser-kentucky.json', ROOT), 'utf8'));
const KY_CSV = readFileSync(new URL('data/cut-chaser/kentucky-2026-27.csv', ROOT), 'utf8');
const US_CSV = readFileSync(new URL('data/cut-chaser/standards-citations.csv', ROOT), 'utf8');
export const BASE = 'cut-chaser/times/kentucky/';
const US_BASE = 'cut-chaser/times/';

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

export const LEVELS = ['B', 'BB', 'A', 'AA', 'AAA', 'AAAA'];
export const KY_GROUPS = ['10U', '11-12', '13-14', 'SR'];
const COURSES = ['scy', 'lcm', 'scm'];
const COURSE_SHORT = { scy: 'SCY', lcm: 'LCM', scm: 'SCM' };
const COURSE_LONG = { scy: 'short course yards', lcm: 'long course meters', scm: 'short course meters' };
const PRICE = 'US$7.99';
const S = DATA.source;
const nb = (s) => s.replace(/ /g, '&nbsp;');
const date = (iso) => nb(formatDate(iso));
const CHECKED = date(DATA.checked);
const US_TS_PAGE = 'https://www.usaswimming.org/times/popular-resources/time-standards';

// ---------------------------------------------------------------- the tables

function readCsv(text, keyCols) {
  const [head, ...lines] = text.trim().split('\n');
  const cols = head.split(',');
  const rows = new Map();
  for (const line of lines) {
    const cells = line.split(',');
    const r = Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
    rows.set(keyCols.map((k) => r[k]).join('|'), r);
  }
  return rows;
}
/** "10U|F|50 free|scy" → { time: "33.79", pdf_text: "00:33.79Y", … } */
const KY = readCsv(KY_CSV, ['age_group', 'gender', 'event', 'course']);
/** "scy|10U|F|50 free" → { B: "39.79", … } */
const US = readCsv(US_CSV, ['course', 'age_group', 'gender', 'event']);
const US_PDF = [...new Set([...US.values()].map((r) => r.source_url))][0];

const kyRow = (ag, g, ev, c) => KY.get(`${ag}|${g}|${ev}|${c}`) ?? null;
const kyCs = (ag, g, ev, c) => {
  const r = kyRow(ag, g, ev, c);
  if (!r) throw new Error(`no Kentucky row ${ag} ${g} ${ev} ${c}`);
  return parseTime(r.time);
};
const usRow = (c, ag, g, ev) => US.get(`${c}|${ag}|${g}|${ev}`) ?? null;

/** Kentucky lists 400/500, 800/1000 and 1500/1650 on one line; the CSV splits them per course. */
const KEY_EVENT = { scy: { '500 free': '400/500 free', '1000 free': '800/1000 free', '1650 free': '1500/1650 free' }, lcm: {}, scm: {} };
for (const c of ['lcm', 'scm']) Object.assign(KEY_EVENT[c], { '400 free': '400/500 free', '800 free': '800/1000 free', '1500 free': '1500/1650 free' });
const lineOf = (ev, c) => KEY_EVENT[c][ev] ?? ev;
/** The PDF's lines for an age group and gender, in its own order (free, back, breast, fly, IM). */
function linesOf(ag, g) {
  const seen = [];
  for (const r of KY.values()) {
    if (r.age_group !== ag || r.gender !== g) continue;
    const l = lineOf(r.event, r.course);
    if (!seen.includes(l)) seen.push(l);
  }
  const first = (l) => l.replace(/^(\d+)\/\d+/, '$1');
  return seen.sort((a, b) => compareEvents(first(a), first(b)));
}
const eventFor = (line, c) => {
  const m = line.match(/^(\d+)\/(\d+) (\w+)$/);
  if (!m) return line;
  return c === 'scy' ? `${m[2]} ${m[3]}` : `${m[1]} ${m[3]}`;
};
const lineLabel = (line) => {
  const m = line.match(/^(\d+)\/(\d+) (\w+)$/);
  return m ? `${m[1]}/${m[2]}&nbsp;${eventLabel(`${m[1]} ${m[3]}`).split(' ')[1]}` : eventLabel(line).replace(' ', '&nbsp;');
};

// ---------------------------------------------------------------- marked numbers

/** A Kentucky cut, as Cut Chaser prints a time. */
const ky = (ag, g, ev, c) => {
  const r = kyRow(ag, g, ev, c);
  if (!r) return '&mdash;';
  const fixed = DATA.corrections.find((x) => x.row === `${ag},${g},${ev},${c}`);
  return `<span class="t" data-ky="${ag}|${g}|${ev}|${c}">${formatTime(parseTime(r.time))}</span>${fixed ? '<a href="#pdf-typo">*</a>' : ''}`;
};
/** A USA Swimming motivational cut, exactly as Cut Chaser's CSV prints it. */
const us = (c, ag, g, ev, lvl) => `<span class="t" data-us="${c}|${ag}|${g}|${ev}|${lvl}">${usRow(c, ag, g, ev)[lvl]}</span>`;
/** refs: ["ky", ag, g, ev, c] or ["us", c, ag, g, ev, lvl] */
const refCs = (ref) => (ref[0] === 'ky' ? kyCs(...ref.slice(1)) : parseTime(usRow(...ref.slice(1, 5))[ref[5]]));
const refStr = (ref) => `${ref[0]}:${ref.slice(1).join('|')}`;
const gap = (a, b) => `<span class="t" data-kygap="${refStr(a)}~${refStr(b)}">${formatGap(refCs(a) - refCs(b))}</span>`;
/** Which USA Swimming motivational level a swim exactly at the Kentucky cut makes (Cut Chaser's standing()). */
export function levelAt(ag, g, ev, c) {
  const r = usRow(c, ag, g, ev);
  if (!r || !kyRow(ag, g, ev, c)) return null;
  const cuts = LEVELS.map((name) => ({ name, cs: parseTime(r[name]), kind: 'national' }));
  return standing(kyCs(ag, g, ev, c), cuts).made?.name ?? 'below B';
}
const level = (ag, g, ev, c) => {
  const v = levelAt(ag, g, ev, c);
  return v ? `<span data-kylevel="${ag}|${g}|${ev}|${c}">${v}</span>` : '&mdash;';
};

// ---------------------------------------------------------------- words

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&rarr;/g, '→')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const GROUP = { '10U': '10 &amp; under', '11-12': '11&ndash;12', '13-14': '13&ndash;14', SR: 'Senior' };
const GROUP_SLUG = { '10U': '10-under', '11-12': '11-12', '13-14': '13-14', SR: 'senior' };
const NEXT = { '10U': '11-12', '11-12': '13-14', '13-14': 'SR', SR: null };
const PREV = { '10U': null, '11-12': '10U', '13-14': '11-12', SR: '13-14' };
const groupDir = (ag) => `${BASE}${GROUP_SLUG[ag]}/`;
const gl = (g) => GENDER_LABEL[g];
const ev = (e) => eventLabel(e).replace(' ', '&nbsp;');
const period = (p) => `${date(p[0])} to ${date(p[1])}`;
const KY_PDF_LINK = `<a href="${S.pdf}">2026&ndash;2027 SCY-SCM-LCM Championship Meet Qualifying Times (PDF)</a>`;

// ---------------------------------------------------------------- shared blocks

function sources(extra = []) {
  const typo = DATA.corrections[0];
  return `
    <h2>Source</h2>
    <ul>
      <li>The Kentucky times: Kentucky Swimming&rsquo;s ${KY_PDF_LINK}, marked &ldquo;${esc(S.revised_as_printed)}&rdquo; (revised ${date(S.revised)}), linked from its <a href="${S.page}">time standards page</a>. It covers the short course yards qualifying period ${period(S.scy_period)} and the long course meters qualifying period ${period(S.lcm_period)}. If this page and the PDF ever disagree, the PDF is right.</li>
      <li id="pdf-typo">One time in the PDF has a typo: the girls 11&ndash;12 200 fly long course cut is printed with a full stop where the colon goes (<span data-pdftext="${typo.row}">${esc(typo.pdf_text)}</span>). We read it as ${ky('11-12', 'F', '200 fly', 'lcm').replace(/<a [^>]*>\*<\/a>/, '')}, and mark it with an asterisk.</li>
      <li>How this page is made: a script copies every time from the PDF&rsquo;s text, and the site&rsquo;s build fails if any time here differs from it. Last checked against Kentucky Swimming&rsquo;s site ${CHECKED}.</li>
${extra.map((x) => `      <li>${x}</li>`).join('\n')}
      <li><strong>Lonexa and Cut Chaser are not affiliated with or endorsed by Kentucky Swimming or USA Swimming.</strong> Kentucky Swimming decides who qualifies; the meet announcement for each championship has the final rules.</li>
    </ul>`;
}

function appBlock(dir) {
  return `
    <h2>Track it in Cut Chaser</h2>
    <p>
      <a href="/cut-chaser/">Cut Chaser</a> is our Android swim time tracker. It carries USA Swimming&rsquo;s national B to AAAA table for every age group. It does not ship Kentucky&rsquo;s state cuts: with Pro you type the ones your swimmer is chasing from this page, and every new time shows how far it is from the state cut.
    </p>
    <p>
      Free to download, and the national cuts are free for one swimmer. <strong>Cut Chaser Pro is ${PRICE} once</strong>, not a subscription, and adds more swimmers, your own meet cuts (like these), a progress chart and a season PDF. No ads, no account; times stay on your phone.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get Cut Chaser on Google Play &rarr;</a>
    </p>`;
}

function faqHtml(faq) {
  return `
    <h2>Questions</h2>
${faq.map(({ q, a }) => `    <h3>${q}</h3>\n    <p>${a}</p>`).join('\n')}`;
}

const faqJsonLd = (faq) =>
  JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: stripTags(q), acceptedAnswer: { '@type': 'Answer', text: stripTags(a) } })),
    },
    null,
    2,
  ).replace(/</g, '\\u003c');

function page({ dir, title, description, h1, body, faq, backHref, backLabel }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="scripts/cut-chaser-kentucky.mjs from Kentucky Swimming's 2026-2027 qualifying times PDF (checked ${DATA.checked})">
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
${faqJsonLd(faq)}
</script>
</head>
<body>

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
      <a href="/cut-chaser/">Cut Chaser</a>
      <a href="/${US_BASE}">Time standards</a>
      <a href="/cut-chaser/privacy/">Privacy</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="${backHref}">&larr; ${backLabel}</a>
    <h1>${h1}</h1>
    <p class="small">Kentucky Swimming 2026&ndash;2027 &middot; last checked ${CHECKED} &middot; not affiliated with Kentucky Swimming</p>
${body}
${faqHtml(faq)}
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. No ads, no affiliate links. Cut Chaser is not affiliated with or endorsed by Kentucky Swimming or USA Swimming.</span>
    <span>
      <a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;
      <a href="/cut-chaser/privacy/">Privacy</a> &nbsp;&middot;&nbsp;
      <a href="/cut-chaser/terms/">Terms</a>
    </span>
  </footer>
</div>

</body>
</html>
`;
  return { dir, html, title, description };
}

/** One gender's table for an age group: every line of the PDF, SCY, LCM and SCM. */
function kyTable(ag, g) {
  const rows = linesOf(ag, g).map(
    (line) => `          <tr><td>${lineLabel(line)}</td>${COURSES.map((c) => `<td class="num">${ky(ag, g, eventFor(line, c), c)}</td>`).join('')}</tr>`,
  );
  return `
    <div class="table-wrap">
      <table class="cuts">
        <thead><tr><th>Event</th>${COURSES.map((c) => `<th>${COURSE_SHORT[c]}</th>`).join('')}</tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>`;
}

/** For 10 & under to 13-14: the USA Swimming level a swim at the state cut makes, SCY and LCM. */
function levelTable(ag) {
  const lines = linesOf(ag, 'F');
  const rows = lines.map(
    (line) =>
      `          <tr><td>${lineLabel(line)}</td>${['F', 'M'].flatMap((g) => ['scy', 'lcm'].map((c) => `<td>${level(ag, g, eventFor(line, c), c)}</td>`)).join('')}</tr>`,
  );
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Event</th><th>Girls SCY</th><th>Girls LCM</th><th>Boys SCY</th><th>Boys LCM</th></tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>`;
}

const levelCounts = (ag) => {
  const n = {};
  for (const g of ['F', 'M'])
    for (const line of linesOf(ag, g))
      for (const c of ['scy', 'lcm']) {
        const v = levelAt(ag, g, eventFor(line, c), c);
        if (v) n[v] = (n[v] ?? 0) + 1;
      }
  return n;
};

// ---------------------------------------------------------------- the hub

/** How many of the 10U–13-14 SCY and LCM cuts sit at BB, as "98 of 154". */
export function bbShare() {
  let bb = 0;
  let all = 0;
  for (const ag of ['10U', '11-12', '13-14']) {
    const n = levelCounts(ag);
    for (const [k, v] of Object.entries(n)) {
      all += v;
      if (k === 'BB') bb += v;
    }
  }
  if (bb * 2 <= all) throw new Error('BB is no longer the most common level; reword the hub FAQ');
  return `${bb} of ${all}`;
}

function hubPage() {
  const dir = BASE;
  const glance = KY_GROUPS.map(
    (ag) =>
      `          <tr><td><a href="/${groupDir(ag)}">${GROUP[ag]}</a></td>${['F', 'M'].flatMap((g) => ['50 free', '100 free'].map((e) => `<td class="num">${ky(ag, g, e, 'scy')}</td>`)).join('')}</tr>`,
  );
  const exUs = ['us', 'scy', '10U', 'F', '50 free'];
  const exKy = ['ky', '10U', 'F', '50 free', 'scy'];
  if (!(refCs([...exUs, 'BB']) > refCs(exKy) && refCs(exKy) > refCs([...exUs, 'A']))) throw new Error('the hub example no longer sits between BB and A');
  const body = `
    <p class="lede">These are Kentucky Swimming&rsquo;s <strong>2026&ndash;2027 state championship qualifying times</strong>: the cut a swimmer needs in an event to swim it at the Kentucky short course or long course championship. Kentucky publishes one sheet for four age groups (10 &amp; under, 11&ndash;12, 13&ndash;14 and Senior), girls and boys, in short course yards, long course meters and short course meters.</p>

    <h2>Qualifying windows</h2>
    <ul>
      <li><strong>Short course yards:</strong> ${period(S.scy_period)}.</li>
      <li><strong>Long course meters:</strong> ${period(S.lcm_period)}.</li>
    </ul>
    <p>A swimmer qualifies for an event by swimming the cut, or faster, in any of the three courses during the window. Under Kentucky Swimming&rsquo;s <a href="${DATA.rules}">championship meet rules</a> a yards time can get a swimmer into the long course meet and a meters time into the short course meet; the entry time is the best time in the meet&rsquo;s own course if there is one. The age that counts is the swimmer&rsquo;s age on the first day of the championship.</p>

    <h2>The 50 and 100 free at a glance (SCY)</h2>
    <div class="table-wrap">
      <table class="cuts">
        <thead><tr><th>Age group</th><th>Girls 50</th><th>Girls 100</th><th>Boys 50</th><th>Boys 100</th></tr></thead>
        <tbody>
${glance.join('\n')}
        </tbody>
      </table>
    </div>
    <p>Every event, in all three courses, is on the age-group pages:</p>
    <ul>
${KY_GROUPS.map((ag) => `      <li><a href="/${groupDir(ag)}">Kentucky ${GROUP[ag]} state cuts, girls and boys</a></li>`).join('\n')}
    </ul>

    <h2>How the state cut compares with B to AAAA</h2>
    <p>Kentucky&rsquo;s cuts are not USA Swimming&rsquo;s motivational times. Kentucky Swimming sets them with its own <a href="${DATA.formula}">formula</a>: a four-year rolling average of the 42nd-place time (12 &amp; under) or 35th-place time (13 &amp; over) on past championship psych sheets. So each one lands somewhere on the national ladder. The girls 10 &amp; under 50 yard free cut is ${ky(...exKy.slice(1))}: ${gap(['us', 'scy', '10U', 'F', '50 free', 'BB'], exKy)} faster than the national BB of ${us('scy', '10U', 'F', '50 free', 'BB')}, and ${gap(exKy, [...exUs, 'A'])} slower than the A of ${us('scy', '10U', 'F', '50 free', 'A')}. A swim exactly at that state cut makes ${level('10U', 'F', '50 free', 'scy')}. Each age-group page has this for every event.</p>

    <h2>Is there a B or Junior Olympics meet in Kentucky?</h2>
    <p>Not under that name. Kentucky Swimming&rsquo;s championship rules list its championships as short course age group, short course senior, long course age group, long course senior and open water. Below the state meet, Kentucky holds <strong>Division championships</strong> instead of a B/BB or Junior Olympics meet. The <a href="${DATA.division_one.pdf}">2027 Division One short course championship</a> (${DATA.division_one.dates}, ${DATA.division_one.place}) says &ldquo;There are no time standards for this meet&rdquo;, and a swimmer may not enter an event in which they already have the state cut. So the state cut is also the line that moves a swimmer up from Divisions to State in that event.</p>
    <p>These are also not the high school times: the KHSAA state swim meet is run separately and has its own qualifying rules.</p>
${appBlock(dir)}
${sources([`The age rule, course rule and championship list: Kentucky Swimming&rsquo;s <a href="${DATA.rules}">championship meet rules</a> (revised December 2023). USA Swimming&rsquo;s motivational times for comparison: <a href="${US_PDF}">USA Swimming&rsquo;s 2028 Motivational Standards PDF</a>, dated 10/10/2025, from its <a href="${US_TS_PAGE}">time standards page</a>.`])}`;

  const faq = [
    {
      q: 'What are the Kentucky swimming state cuts for 2026&ndash;2027?',
      a: `Kentucky Swimming&rsquo;s championship qualifying times, revised ${date(S.revised)}. For example, the 10 &amp; under girls 50 yard free cut is ${ky('10U', 'F', '50 free', 'scy')} and the 10 &amp; under boys cut is ${ky('10U', 'M', '50 free', 'scy')}. Every event is on the age-group pages, in yards, long course meters and short course meters.`,
    },
    {
      q: 'When is the qualifying window?',
      a: `Short course yards times count from ${period(S.scy_period)}; long course meters times from ${period(S.lcm_period)}, as printed on the 2026&ndash;2027 sheet.`,
    },
    {
      q: 'Can a long course time qualify for the short course state meet?',
      a: 'Yes. A cut in any of the three courses (yards, long course meters, short course meters) during the qualifying period makes a swimmer eligible for that event, under Kentucky Swimming&rsquo;s championship rules. Check the meet announcement for each meet&rsquo;s details.',
    },
    {
      q: 'Are these the same as USA Swimming&rsquo;s B, BB and A times?',
      a: `No. They are Kentucky&rsquo;s own, worked out from past state meet results. For 10 &amp; under to 13&ndash;14, a swim at the state cut makes USA Swimming&rsquo;s BB (but not A) in <span data-kyshare="BB">${bbShare()}</span> of the yards and long course events; see <a href="/${US_BASE}">the national B to AAAA tables</a> to compare.`,
    },
  ];

  return page({
    dir,
    title: 'Kentucky swimming state cuts 2026–2027: championship qualifying times | Cut Chaser',
    description: 'Kentucky Swimming’s 2026–2027 state championship qualifying times for 10 & under, 11–12, 13–14 and Senior, girls and boys, SCY, LCM and SCM, with the qualifying windows and Division meets.',
    h1: 'Kentucky swimming state cuts, 2026&ndash;2027',
    body,
    faq,
    backHref: `/${US_BASE}`,
    backLabel: 'All time standards',
  });
}

// ---------------------------------------------------------------- age-group pages

/** Each page leads with a different event, so no two read the same. */
const FOCUS = { '10U': '50 back', '11-12': '100 breast', '13-14': '200 im', SR: '100 fly' };

function groupPage(ag) {
  const dir = groupDir(ag);
  const focus = FOCUS[ag];
  const next = NEXT[ag];
  const prev = PREV[ag];
  const name = GROUP[ag];
  const hasLevels = ag !== 'SR';
  const counts = hasLevels ? levelCounts(ag) : null;
  const countLine = hasLevels
    ? `Against USA Swimming&rsquo;s ${name} motivational times, a swim exactly at a Kentucky cut makes ${LEVELS.filter((l) => counts[l])
        .map((l) => `${l} in <span data-kycount="${ag}|${l}">${counts[l]}</span>`)
        .join(', ')}${counts['below B'] ? ` and no cut in <span data-kycount="${ag}|below B">${counts['below B']}</span>` : ''} of the yards and long course events (girls and boys together).`
    : '';

  const fx = (g, c) => ['ky', ag, g, focus, c];
  const nextLine = next
    ? `At ${GROUP[next]} the girls&rsquo; ${ev(focus)} yards cut is ${ky(next, 'F', focus, 'scy')}, ${gap(fx('F', 'scy'), ['ky', next, 'F', focus, 'scy'])} faster than here.`
    : `Senior is the top of the sheet. Compared with 13&ndash;14, the girls&rsquo; ${ev(focus)} yards cut is ${gap(['ky', '13-14', 'F', focus, 'scy'], fx('F', 'scy'))} faster and the boys&rsquo; ${gap(['ky', '13-14', 'M', focus, 'scy'], fx('M', 'scy'))} faster.`;
  const boysVsGirls =
    kyCs(ag, 'M', focus, 'scy') < kyCs(ag, 'F', focus, 'scy')
      ? `the boys&rsquo; cut is ${gap(fx('F', 'scy'), fx('M', 'scy'))} faster`
      : kyCs(ag, 'M', focus, 'scy') > kyCs(ag, 'F', focus, 'scy')
        ? `the boys&rsquo; cut is ${gap(fx('M', 'scy'), fx('F', 'scy'))} slower`
        : 'the cuts are the same';

  const notes = {
    '10U': `The 10 &amp; under sheet has ${linesOf('10U', 'F').length} events. The 100 IM has a yards and a short course meters cut but no long course cut, because the 100 IM isn&rsquo;t swum in a 50-meter pool. Distance free and the 200s of stroke start at 11&ndash;12.`,
    '11-12': `11&ndash;12 adds the 400/500 free and the 200s of stroke. At the <a href="${DATA.lc_2026.pdf}">2026 long course championship</a> (${DATA.lc_2026.dates}), an 11&ndash;12 swimmer with the 100 cut in back, breast or fly could also swim the 200 of that stroke; check the 2027 meet announcement to see whether the rule carries over.`,
    '13-14': `13&ndash;14 adds the 800/1000 and 1500/1650 free and the 400 IM, and drops the 50s of back, breast and fly. At the <a href="${DATA.lc_2026.pdf}">2026 long course championship</a> (${DATA.lc_2026.dates}), the 13&ndash;14 cut was the standard for every 14 &amp; under event, whatever the swimmer&rsquo;s age.`,
    SR: `The Senior sheet has the same events as 13&ndash;14. At the <a href="${DATA.lc_2026.pdf}">2026 long course championship</a> (${DATA.lc_2026.dates}), the Senior cut was the standard for every Open event, whatever the swimmer&rsquo;s age, so a fast 13&ndash;14 swimmer could enter an Open event with a Senior cut. Check each meet announcement for its age groups.`,
  };

  const body = `
    <p class="lede">Kentucky Swimming&rsquo;s 2026&ndash;2027 state championship cuts for <strong>${name === 'Senior' ? 'Senior' : `${name}`} girls and boys</strong>: every event on the sheet, in short course yards, long course meters and short course meters. A swim at or under the cut during the qualifying window makes a swimmer eligible for that event at the Kentucky championship.</p>

    <h2>At a glance</h2>
    <ul>
      <li>In the ${ev(focus)}, the girls&rsquo; cut is ${ky(ag, 'F', focus, 'scy')} in yards, ${ky(ag, 'F', focus, 'lcm')} long course and ${ky(ag, 'F', focus, 'scm')} short course meters; ${boysVsGirls} in yards (${ky(ag, 'M', focus, 'scy')}).</li>
      <li>${nextLine}</li>
${hasLevels ? `      <li>${countLine}</li>\n` : ''}      <li>Yards window: ${period(S.scy_period)}. Long course window: ${period(S.lcm_period)}.</li>
    </ul>

    <h2>Girls ${name}</h2>
${kyTable(ag, 'F')}

    <h2>Boys ${name}</h2>
${kyTable(ag, 'M')}
    <p class="small">From Kentucky Swimming&rsquo;s ${KY_PDF_LINK}, revised ${date(S.revised)}. Times are shown the way a results sheet prints them; the PDF pads every time to minutes and adds a course letter (Y, L or S).</p>
${
  hasLevels
    ? `
    <h2>Where each state cut sits on USA Swimming&rsquo;s ladder</h2>
    <p>The level a swim exactly at the Kentucky cut makes against USA Swimming&rsquo;s ${name} motivational times (<a href="/${US_BASE}">B to AAAA</a>), worked out by Cut Chaser&rsquo;s own code. &ldquo;A&rdquo; means the state cut is at least as fast as the national A but slower than AA. Short course meters is left out, as on our national tables.</p>
${levelTable(ag)}`
    : `
    <h2>Senior and the national times</h2>
    <p>USA Swimming&rsquo;s motivational times go by age (15&ndash;16, 17&ndash;18), while Kentucky&rsquo;s Senior cut covers every age that swims Senior or Open events, so there is no one national table to line it up with. For a 15&ndash;16 or 17&ndash;18 swimmer, the <a href="/${US_BASE}">national B to AAAA tables</a> show the motivational times for their age.</p>`
}

    <h2>Rules for this age group</h2>
    <p>${notes[ag]}</p>

    <h2>Other Kentucky age groups</h2>
    <ul>
${prev ? `      <li><a href="/${groupDir(prev)}">Kentucky ${GROUP[prev]} state cuts</a></li>\n` : ''}${next ? `      <li><a href="/${groupDir(next)}">Kentucky ${GROUP[next]} state cuts</a></li>\n` : ''}      <li><a href="/${BASE}">All Kentucky age groups, qualifying windows and Division meets</a></li>
    </ul>
${appBlock(dir)}
${sources(hasLevels ? [`USA Swimming&rsquo;s motivational times for comparison: <a href="${US_PDF}">2028 Motivational Standards PDF</a>, dated 10/10/2025, from USA Swimming&rsquo;s <a href="${US_TS_PAGE}">time standards page</a>.`] : [])}`;

  const faq = [
    {
      q: `What is the Kentucky state cut in the ${ev(focus)} for ${name === 'Senior' ? 'Senior' : name} swimmers?`,
      a: `Girls: ${ky(ag, 'F', focus, 'scy')} in yards, ${ky(ag, 'F', focus, 'lcm')} long course. Boys: ${ky(ag, 'M', focus, 'scy')} in yards, ${ky(ag, 'M', focus, 'lcm')} long course. These are the 2026&ndash;2027 cuts.`,
    },
    {
      q: 'Which age group does a swimmer use?',
      a: 'Their age on the first day of the championship, under Kentucky Swimming&rsquo;s championship meet rules. A birthday during the qualifying window doesn&rsquo;t matter; the meet&rsquo;s first day does.',
    },
    hasLevels
      ? {
          q: `Is the Kentucky ${name} cut a BB or an A time?`,
          a: `Neither exactly: it is Kentucky&rsquo;s own time. In the ${ev(focus)}, a swim at the girls&rsquo; yards state cut makes USA Swimming&rsquo;s ${level(ag, 'F', focus, 'scy')}, and at the boys&rsquo; makes ${level(ag, 'M', focus, 'scy')}. The table above has every event.`,
        }
      : {
          q: 'Is there an age limit for Senior?',
          a: 'The sheet does not print one. Which ages swim Senior and Open events is set in each championship&rsquo;s meet announcement.',
        },
  ];

  const plain = stripTags(name);
  return page({
    dir,
    title: `Kentucky swimming state cuts 2026–2027: ${plain} girls and boys | Cut Chaser`,
    description: `Kentucky Swimming’s 2026–2027 state championship cuts for ${plain} girls and boys: every event in yards, long course and short course meters${hasLevels ? ', and where each sits against USA Swimming’s B to AAAA' : ''}.`,
    h1: `Kentucky ${name} state cuts, 2026&ndash;2027`,
    body,
    faq,
    backHref: `/${BASE}`,
    backLabel: 'Kentucky state cuts',
  });
}

// ---------------------------------------------------------------- write

export function allPages() {
  return [hubPage(), ...KY_GROUPS.map(groupPage)];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pages = allPages();
  for (const { dir, html } of pages) {
    for (const needle of ['<!--', 'MAINTAINER', 'undefined', 'NaN', 'null']) {
      if (html.includes(needle)) throw new Error(`${dir}: found ${JSON.stringify(needle)} in output`);
    }
    mkdirSync(new URL(dir, ROOT), { recursive: true });
    writeFileSync(new URL(`${dir}index.html`, ROOT), html);
  }
  console.log(`${BASE}  ${pages.length} pages`);
}

/**
 * Generates the Cut Chaser time-standards pages:
 *
 *   cut-chaser/times/index.html                 the hub: B to AAAA in plain words
 *   cut-chaser/times/<girls|boys>-<age>/        one table page per age group and gender (10),
 *                                               SCY and LCM tables for every event
 *   cut-chaser/times/<girls|boys>-<age>/*.pdf   two one-page charts to print, yards and meters (20),
 *                                               drawn by scripts/cut-chaser-chart.mjs; the same charts are
 *                                               in the table page as its print view
 *   cut-chaser/times/<question>/                one explainer per question with real search demand
 *
 * Run it, then build.mjs (sitemap + the Play-link referrer check), then the test:
 *
 *   node scripts/cut-chaser-times.mjs && node build.mjs && node --test scripts/cut-chaser-times.test.mjs
 *
 * **No time on these pages is typed by hand.** Every cut comes from
 * data/cut-chaser/standards-citations.csv, a byte-for-byte copy of Cut Chaser's
 * rules/standards-citations.csv (lonexa-cut-chaser, origin/main): the 482 rows of
 * USA Swimming's own "2028 Motivational Standards" PDF (dated 10/10/2025), each
 * with the PDF page it is on. Gaps, ages and "which cut does this make" are
 * worked out by byte-for-byte copies of the app's own src/domain/{time,age,
 * events,cuts}.ts in scripts/cut-chaser/. Do not edit the copies; when the
 * app's change, copy them over and re-run this.
 *
 * Every number on a page is wrapped in a span saying where it came from
 * (data-cut, data-gap, data-time, data-age, data-standing). The test re-derives
 * each one from the app's CSV and fails if any differs, or if any time-shaped
 * number on a page is not wrapped.
 *
 * Licensing rules (../lonexa-cut-chaser/docs/STANDARDS-LICENSING.md): the
 * standards are named as USA Swimming's, every page links USA Swimming's own
 * page and PDF, no logo, a "not affiliated with or endorsed by USA Swimming"
 * line, the national motivational table only, no LSC or meet cuts, nothing
 * from SWIMS. SCM rows are in the CSV but not on these pages (US clubs swim
 * yards and meters; the task asked for SCY and LCM).
 *
 * Like the other generators, this only creates and overwrites files.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { formatGap, formatTime, parseTime } from './cut-chaser/time.ts';
import { AGE_GROUPS, AGE_GROUP_LABEL, ageGroupFor, ageOn, formatDate } from './cut-chaser/age.ts';
import { compareEvents, eventLabel, GENDER_LABEL, splitEvent } from './cut-chaser/events.ts';
import { standing } from './cut-chaser/cuts.ts';
import { chartLayout, chartPdf, chartSvg } from './cut-chaser-chart.mjs';

const ROOT = new URL('../', import.meta.url);
const DATA = JSON.parse(readFileSync(new URL('data/cut-chaser-times.json', ROOT), 'utf8'));
export const CSV_TEXT = readFileSync(new URL('data/cut-chaser/standards-citations.csv', ROOT), 'utf8');
const BASE = 'cut-chaser/times/';

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

export const LEVELS = ['B', 'BB', 'A', 'AA', 'AAA', 'AAAA'];
const COURSES = ['scy', 'lcm'];
const COURSE_LONG = { scy: 'short course yards', lcm: 'long course meters' };
const COURSE_SHORT = { scy: 'SCY', lcm: 'LCM' };
const POOL = { scy: '25-yard pool', lcm: '50-meter pool' };

const TS_PAGE = 'https://www.usaswimming.org/times/popular-resources/time-standards';
const RULEBOOK = 'https://www.usaswimming.org/docs/default-source/governance/governance-lsc-website/rules_policies/rulebooks/2026-rulebook.pdf';
/** Which standards these are, as printed on every chart. */
const VERSION = '2024–2028';
const REVISED = '10/10/2025';
const PRICE = 'US$7.99';
const CHECKED_LONG = formatDate(DATA.checked).replace(/ /g, '&nbsp;');

// ---------------------------------------------------------------- the table

/** "scy|10U|F|50 free" → { B: "39.79", …, page: "1" } */
export function parseCsv(text) {
  const [head, ...lines] = text.trim().split('\n');
  const cols = head.split(',');
  const rows = new Map();
  for (const line of lines) {
    const cells = line.split(',');
    const r = Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
    rows.set(`${r.course}|${r.age_group}|${r.gender}|${r.event}`, r);
  }
  return rows;
}
const ROWS = parseCsv(CSV_TEXT);
const PDF_URL = [...new Set([...ROWS.values()].map((r) => r.source_url))];
if (PDF_URL.length !== 1) throw new Error('expected one source PDF');
const PDF = PDF_URL[0];

const row = (c, ag, g, ev) => {
  const r = ROWS.get(`${c}|${ag}|${g}|${ev}`);
  if (!r) throw new Error(`no row ${c} ${ag} ${g} ${ev}`);
  return r;
};
const eventsOf = (c, ag, g) =>
  [...ROWS.values()].filter((r) => r.course === c && r.age_group === ag && r.gender === g).map((r) => r.event).sort(compareEvents);
const coursePages = (c) => {
  const ps = [...new Set([...ROWS.values()].filter((r) => r.course === c).map((r) => Number(r.source_page)))].sort((a, b) => a - b);
  return `${ps[0]}&ndash;${ps.at(-1)}`;
};
const pageOf = (c, ag, g) => [...new Set(eventsOf(c, ag, g).map((ev) => row(c, ag, g, ev).source_page))].join(', ');

// ---------------------------------------------------------------- marked numbers

/**
 * A reference to a time: a cut ["scy","10U","F","50 free","A"], optionally
 * moved by `plus` hundredths for a worked example.
 */
const refStr = (r) => `${r.slice(0, 5).join('|')}${r[5] ? `|${r[5] > 0 ? '+' : ''}${r[5]}` : ''}`;
export function refCs(ref) {
  const [c, ag, g, ev, lvl, plus] = ref;
  return parseTime(row(c, ag, g, ev)[lvl]) + (plus || 0);
}
/** The cut itself, exactly as the CSV prints it. */
const cut = (c, ag, g, ev, lvl) => `<span class="t" data-cut="${c}|${ag}|${g}|${ev}|${lvl}">${row(c, ag, g, ev)[lvl]}</span>`;
/** A worked-example time: a cut plus some hundredths. */
const time = (ref) => `<span class="t" data-time="${refStr(ref)}">${formatTime(refCs(ref))}</span>`;
/** The gap between two times, always positive. */
const gap = (a, b) => `<span class="t" data-gap="${refStr(a)}~${refStr(b)}">${formatGap(refCs(a) - refCs(b))}</span>`;
/** Which cut a time makes against a table's ladder (the app's standing()). */
function standingOf(ref, c, ag, g, ev) {
  const cuts = LEVELS.map((name) => ({ name, cs: parseTime(row(c, ag, g, ev)[name]), kind: 'national' }));
  return standing(refCs(ref), cuts);
}
const madeSpan = (ref, c, ag, g, ev, field = 'made') => {
  const s = standingOf(ref, c, ag, g, ev);
  const v = s[field]?.name ?? 'none';
  return `<span data-standing="${refStr(ref)}~${c}|${ag}|${g}|${ev}~${field}">${v === 'none' ? 'no cut yet' : v}</span>`;
};
const ageSpan = (birth, on) => `<span data-age="${birth}~${on}">${ageOn(birth, on)}</span>`;
const groupSpan = (birth, on) => `<span data-group="${birth}~${on}">${AGE_GROUP_LABEL[ageGroupFor(ageOn(birth, on))]}</span>`;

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
const AGL = (ag) => esc(AGE_GROUP_LABEL[ag]).replace('–', '&ndash;');
const AGE_SLUG = { '10U': '10-under', '11-12': '11-12', '13-14': '13-14', '15-16': '15-16', '17-18': '17-18' };
const GSLUG = { F: 'girls', M: 'boys' };
const gl = (g) => GENDER_LABEL[g];
const tableDir = (g, ag) => `${BASE}${GSLUG[g]}-${AGE_SLUG[ag]}/`;
const tableName = (g, ag) => `${gl(g)} ${AGL(ag)}`;
const ev = (e) => eventLabel(e).replace(' ', '&nbsp;');
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const article = (lvl) => (lvl.startsWith('A') ? 'an' : 'a');
const NEXT_AGE = { '10U': '11-12', '11-12': '13-14', '13-14': '15-16', '15-16': '17-18', '17-18': null };
const PREV_AGE = { '10U': null, '11-12': '10U', '13-14': '11-12', '15-16': '13-14', '17-18': '15-16' };
const AGES_IN = { '10U': '10 or younger', '11-12': '11 or 12', '13-14': '13 or 14', '15-16': '15 or 16', '17-18': '17 or 18' };

// ---------------------------------------------------------------- shared blocks

function sources({ pages, extra = [] }) {
  return `
    <h2>Source</h2>
    <ul>
      <li>The times: USA Swimming&rsquo;s <a href="${PDF}">2028 Motivational Standards (age group) PDF</a>, dated 10/10/2025: the 2024&ndash;2028 age-group motivational standards as revised in 2025${pages ? `, ${pages}` : ''}. It is linked from USA Swimming&rsquo;s own <a href="${TS_PAGE}">time standards page</a>, which always has the current version. If this page and the PDF ever disagree, the PDF is right.</li>
      <li>How this page is made: a script copies the times from the same 482-row table Cut Chaser ships, and the site&rsquo;s build fails if any time here differs from it. Checked ${CHECKED_LONG}.</li>
${extra.map((x) => `      <li>${x}</li>`).join('\n')}
      <li>Cut Chaser and Lonexa are not affiliated with or endorsed by USA Swimming. These are the national motivational times only: LSC, Sectionals and meet qualifying times are set by each meet, so check the meet announcement.</li>
    </ul>`;
}

/** The link to the hand-written card maker, opened on this page's age group where it has one. */
const cardLine = (g, ag) =>
  `
    <p>Got a new time? <a href="/cut-chaser/swim-cut-card/${ag ? `?age=${ag}&amp;gender=${g}` : ''}">Make a swim cut card</a>: type the time, see the cut it makes, and save a picture of it.</p>`;

function appBlock(dir, line) {
  return `
    <h2>Track it in Cut Chaser</h2>
    <p>
      <a href="/cut-chaser/">Cut Chaser</a> is our Android swim time tracker, and it carries every one of these tables (short course meters too).
      ${line}
    </p>
    <p>
      Free to download, and the whole answer is free for one swimmer. <strong>Cut Chaser Pro is ${PRICE} once</strong>, not a subscription, and adds more swimmers, your own meet cuts, a progress chart and a season PDF. No ads, no account; times stay on your phone.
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

function page({ dir, title, description, h1, body, faq, charts = false, backHref = `/${BASE}`, backLabel = 'All USA Swimming time standards' }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="scripts/cut-chaser-times.mjs from Cut Chaser's rules/standards-citations.csv (checked ${DATA.checked})">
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
${charts ? '<link rel="stylesheet" href="/assets/cut-chaser/time-charts.css">\n<script type="module" src="/assets/cut-chaser/time-charts.js"></script>\n<noscript><style>.needs-js { display: none; }</style></noscript>\n' : ''}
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
      <a href="/${BASE}">Time standards</a>
      <a href="/cut-chaser/privacy/">Privacy</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="${backHref}">&larr; ${backLabel}</a>
    <h1>${h1}</h1>
${body}
${faqHtml(faq)}
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. No ads, no affiliate links. Cut Chaser is not affiliated with or endorsed by USA Swimming.</span>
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

/** One full B–AAAA table for a course, age group and gender. */
function standardsTable(c, ag, g) {
  const rows = eventsOf(c, ag, g).map(
    (e) =>
      `          <tr><td>${ev(e)}</td>${LEVELS.map((l) => `<td class="num">${cut(c, ag, g, e, l)}</td>`).join('')}</tr>`,
  );
  return `
    <p class="small">${tableName(g, ag)}, ${COURSE_LONG[c]} (${POOL[c]}). USA Swimming PDF page ${pageOf(c, ag, g)}.</p>
    <div class="table-wrap">
      <table class="cuts">
        <thead><tr><th>Event</th>${LEVELS.map((l) => `<th>${l}</th>`).join('')}</tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>`;
}

// ---------------------------------------------------------------- printable charts

const CHART_COURSE = { scy: 'yards', lcm: 'meters' };
const plainName = (g, ag) => `${gl(g)} ${AGE_GROUP_LABEL[ag]}`;
export const chartFile = (c, ag, g) => `${tableDir(g, ag)}${GSLUG[g]}-${AGE_SLUG[ag]}-${CHART_COURSE[c]}-swim-time-chart-2024-2028.pdf`;

function chartOf(c, ag, g) {
  return chartLayout({
    title: `${plainName(g, ag)} swim time chart`,
    course: CHART_COURSE[c],
    courseNote: `${COURSE_LONG[c][0].toUpperCase()}${COURSE_LONG[c].slice(1)} (${COURSE_SHORT[c]}), ${POOL[c]}`,
    levels: LEVELS,
    rows: eventsOf(c, ag, g).map((e) => ({
      label: eventLabel(e),
      stroke: splitEvent(e).stroke,
      cuts: LEVELS.map((l) => ({ time: row(c, ag, g, e)[l], key: `${c}|${ag}|${g}|${e}|${l}` })),
    })),
    version: VERSION,
    revised: REVISED,
    pdfPage: pageOf(c, ag, g),
  });
}

/** Every chart as a PDF: { path, pdf }. */
export function allCharts() {
  return COURSES.flatMap((c) =>
    AGE_GROUPS.flatMap((ag) =>
      ['F', 'M'].map((g) => ({
        c, ag, g,
        path: chartFile(c, ag, g),
        pdf: chartPdf(chartOf(c, ag, g), {
          title: `${plainName(g, ag)} swim time chart, ${CHART_COURSE[c]}, ${VERSION}`,
          subject: `USA Swimming motivational times, B to AAAA, revision dated ${REVISED}. Not affiliated with USA Swimming.`,
        }),
      })),
    ),
  );
}

/** The chart section of a table page: a PDF and a print view for each course. */
function chartSection(g, ag) {
  const one = (c) => {
    const word = CHART_COURSE[c];
    return `
    <details class="chart-view" id="chart-${word}">
      <summary>${word === 'yards' ? 'Yards' : 'Meters'} chart (${COURSE_SHORT[c]}): see it or print it</summary>
      <p class="chart-actions"><button type="button" class="cta needs-js" data-print="${word}">Print this chart</button> <a href="/${chartFile(c, ag, g)}">${tableName(g, ag)} ${word} chart (PDF)</a></p>
${chartSvg(chartOf(c, ag, g), `${plainName(g, ag)} ${word} swim time chart: every individual event, B to AAAA. The same times are in the table on this page.`)}
    </details>`;
  };
  return `
    <h2 id="charts">Print it: one page for the fridge or swim bag</h2>
    <p>Every individual event for ${name2(g, ag)}, B to AAAA, on one letter page that prints in black and white, with a blank &ldquo;My best time&rdquo; column to write in. PDF: <a href="/${chartFile('scy', ag, g)}">yards</a> or <a href="/${chartFile('lcm', ag, g)}">meters</a>.</p>
    <p class="chart-name needs-js" id="print-yards"><span id="print-meters"></span><label for="chart-name">Name on the chart (optional)</label><input id="chart-name" type="text" maxlength="30" autocomplete="off"><span class="small">Stays on this page. Leave it empty to write it by hand.</span></p>${one('scy')}${one('lcm')}`;
}
const name2 = (g, ag) => tableName(g, ag).toLowerCase();

/** The hub's picker. Without JavaScript the full list of PDFs below it does the same job. */
function chartPicker() {
  const option = (value, label) => `<option value="${value}">${label}</option>`;
  const start = { c: 'scy', ag: AGE_GROUPS[0], g: 'F' };
  return `
    <h2 id="charts">Print a one-page chart</h2>
    <form class="calc chart-picker needs-js" id="chart-picker" autocomplete="off">
      <div class="calc-fields">
        <div class="calc-field"><label for="p-age">Age group</label><select id="p-age">${AGE_GROUPS.map((ag) => option(AGE_SLUG[ag], AGL(ag))).join('')}</select></div>
        <div class="calc-field"><label for="p-gender">Girls or boys</label><select id="p-gender">${['F', 'M'].map((g) => option(GSLUG[g], gl(g))).join('')}</select></div>
        <div class="calc-field"><label for="p-course">Yards or meters</label><select id="p-course">${option('yards', 'Yards (SCY)')}${option('meters', 'Meters (LCM)')}</select></div>
      </div>
      <p class="chart-actions"><a class="cta" id="p-pdf" href="/${chartFile(start.c, start.ag, start.g)}">Open the PDF</a> <a id="p-view" href="/${tableDir(start.g, start.ag)}#print-yards">Print view, with a name</a></p>
      <p class="calc-note" id="p-said" aria-live="polite">${tableName(start.g, start.ag)}, yards: every individual event, B to AAAA, on one letter page.</p>
    </form>
    <details class="chart-list">
      <summary>All 20 charts (PDF)</summary>
      <ul>
${AGE_GROUPS.flatMap((ag) => ['F', 'M'].map((g) => `        <li>${tableName(g, ag)}: ${COURSES.map((c) => `<a href="/${chartFile(c, ag, g)}">${CHART_COURSE[c]}</a>`).join(', ')}</li>`)).join('\n')}
      </ul>
    </details>
    <p class="small">Times from USA Swimming&rsquo;s ${VERSION.replace('–', '&ndash;')} standards, revision dated ${REVISED}. Lonexa is not affiliated with USA Swimming.</p>`;
}

function tableGrid() {
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Age group</th><th>Girls</th><th>Boys</th></tr></thead>
        <tbody>
${AGE_GROUPS.map((ag) => `          <tr><td>${AGL(ag)}</td>${['F', 'M'].map((g) => `<td><a href="/${tableDir(g, ag)}">${gl(g)} ${AGL(ag)}</a></td>`).join('')}</tr>`).join('\n')}
        </tbody>
      </table>
    </div>`;
}

// ---------------------------------------------------------------- explainers (real demand: data/cut-chaser-times.json)

const LEVEL_PAGES = {
  B: {
    slug: 'what-is-a-b-time',
    h1: 'What is a B time in swimming?',
    title: 'What is a B time in swimming? USA Swimming B cuts by age | Cut Chaser',
    description: 'A B time is the first of USA Swimming’s six motivational standards. What it means, the B cut in the 50 and 100 free for every age group, and how far it is to BB.',
    meaning:
      'A B time is the first rung of USA Swimming&rsquo;s motivational ladder: the slowest of the six standards. For many young swimmers it is the first standard they make.',
    use: 'Meets say in their announcement which times they accept for entry. Some local meets are open to everyone; others ask for a B in each event a swimmer enters. A B in one event says nothing about the others: every event, course and age group has its own cut.',
  },
  BB: {
    slug: 'how-to-get-a-bb-time',
    h1: 'What is a BB time in swimming, and how do you get one?',
    title: 'How to get a BB time in swimming: BB cuts by age, with the gap from B | Cut Chaser',
    description: 'BB is the second of USA Swimming’s six motivational times. The BB cut for every age group in the 50 and 100 free, how far it is from B, and how to tell when a swim makes it.',
    meaning:
      'BB (said &ldquo;double B&rdquo;) is the second of USA Swimming&rsquo;s six motivational standards: faster than B, slower than A. Of the six, it is the one families search for most.',
    use: 'Meets that use the national standards say which ones in their announcement: one meet may ask for a B to enter, another may hold some events for swimmers without an A yet. The national table only says what the times are, not who may enter.',
  },
  A: {
    slug: 'what-is-an-a-time',
    h1: 'What is an A time in swimming?',
    title: 'What is an A time in swimming? USA Swimming A cuts by age group | Cut Chaser',
    description: 'An A time is the middle of USA Swimming’s six motivational standards. The A cut in the 50 and 100 free for every age group, how far it is from BB, and what the next step is.',
    meaning:
      'An A time is the third of USA Swimming&rsquo;s six motivational standards, in the middle of the ladder: faster than B and BB, slower than AA, AAA and AAAA. Clubs and meets talk about &ldquo;A swimmers&rdquo; and &ldquo;A meets&rdquo;, but the cut is always per event.',
    use: 'Many meets that call themselves &ldquo;A&rdquo; or &ldquo;A/BB&rdquo; meets use the A cut for entry; LSC championship meets usually publish their own qualifying times instead, which can be faster or slower than the national A. Cut Chaser keeps those meet cuts separate from the national ones (they are typed in by the family, with Pro).',
  },
  AA: {
    slug: 'what-is-an-aa-time',
    h1: 'What is an AA time in swimming?',
    title: 'What is an AA time in swimming? USA Swimming AA cuts by age | Cut Chaser',
    description: 'AA is the fourth of USA Swimming’s six motivational standards, one step past A. The AA cut in the 50 and 100 free for every age group and how far it is from A.',
    meaning:
      'AA is the fourth of USA Swimming&rsquo;s six motivational standards, the first rung past A. In every short course yards and long course meters event in the table, the step from A to AA is smaller than the step from BB to A.',
    use: 'Few meets use AA itself for entry. It is mostly a goal: a way to keep measuring progress once the A is in hand.',
  },
  AAA: {
    slug: 'what-is-an-aaa-time',
    h1: 'What is an AAA time in swimming?',
    title: 'What is an AAA time in swimming? USA Swimming AAA cuts by age | Cut Chaser',
    description: 'AAA is the fifth of USA Swimming’s six motivational standards. The AAA cut in the 50 and 100 free for every age group, and the gap from AA and to AAAA.',
    meaning:
      'AAA (&ldquo;triple A&rdquo;) is the fifth of USA Swimming&rsquo;s six motivational standards, one step below the top.',
    use: 'Like AA, it is mainly a goal rather than an entry time. The meets these swimmers aim for, such as Sectionals or Futures, publish their own qualifying times; this site does not list them.',
  },
  AAAA: {
    slug: 'what-is-an-aaaa-time',
    h1: 'What is an AAAA time in swimming?',
    title: 'What is an AAAA time in swimming? USA Swimming AAAA cuts by age | Cut Chaser',
    description: 'AAAA is the fastest of USA Swimming’s six motivational standards. The AAAA cut in the 50 and 100 free for every age group and how far it is from AAA.',
    meaning:
      'AAAA (&ldquo;quad A&rdquo;) is the top of USA Swimming&rsquo;s motivational ladder: the fastest of the six standards.',
    use: 'There is nothing above AAAA in the motivational table. Past it, the goals are the qualifying times of national-level meets, which USA Swimming and each meet publish separately.',
  },
};

// ---------------------------------------------------------------- the hub

function hubPage() {
  const dir = BASE;
  const ex = ['scy', '10U', 'F', '50 free'];
  const ladder = LEVELS.map((l, i) => {
    const step = i === 0 ? '&mdash;' : gap([...ex, LEVELS[i - 1]], [...ex, l]);
    return `          <tr><td><a href="/${BASE}${LEVEL_PAGES[l].slug}/">${l}</a></td><td class="num">${cut(...ex, l)}</td><td class="num">${step}</td></tr>`;
  });
  const words = {
    B: 'The first rung. The slowest of the six.',
    BB: '&ldquo;Double B&rdquo;. One step faster.',
    A: 'The middle. Many meets and clubs talk in A times.',
    AA: 'One step past A.',
    AAA: '&ldquo;Triple A&rdquo;. Near the top.',
    AAAA: '&ldquo;Quad A&rdquo;. The fastest of the six.',
  };
  const exampleSwim = [...ex, 'A', 14];
  const body = `
    <p class="lede"><strong>USA Swimming motivational times</strong> are six time standards for each age-group event, from B (the slowest) through BB, A, AA and AAA to AAAA (the fastest). These are the 2024&ndash;2028 times, as revised in 2025.</p>
${chartPicker()}

    <h2>B to AAAA in plain words</h2>
    <ul>
${LEVELS.map((l) => `      <li><strong><a href="/${BASE}${LEVEL_PAGES[l].slug}/">${l}</a></strong>: ${words[l]}</li>`).join('\n')}
    </ul>
    <p>USA Swimming sets them to give young swimmers goals, and many meets use them for entry. Each cut is a single time for one event, one course, one age group and one gender. A swim <strong>makes</strong> a cut when it is equal to or faster than it. So a swimmer is never &ldquo;an A swimmer&rdquo; across the board: they might have an A in the 50 free, a BB in the 100 back and no cut yet in the 200 fly.</p>

    <h2>What the ladder looks like</h2>
    <p>Girls 10 &amp; under, 50 yard freestyle. Each step is faster than the one before:</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Cut</th><th>Time</th><th>Faster than the cut before by</th></tr></thead>
        <tbody>
${ladder.join('\n')}
        </tbody>
      </table>
    </div>
    <p>A 10-year-old girl who swims ${time(exampleSwim)} has made ${madeSpan(exampleSwim, ...ex)} and is ${gap(exampleSwim, [...ex, 'A'])} off the A of ${cut(...ex, 'A')}. That gap, to the hundredth, is what Cut Chaser shows after every swim.</p>${cardLine()}

    <h2>The full tables</h2>
    <p>Every individual event, B to AAAA, short course yards and long course meters on one page per age group:</p>
${tableGrid()}
    <p>Which table applies is decided by the swimmer&rsquo;s age on the <strong>first day of the meet</strong> (<a href="/${BASE}age-up-rules/">age-up rules</a>), and by the pool: a time swum in yards is only compared with yards cuts (<a href="/${BASE}scy-vs-lcm/">SCY vs LCM</a>).</p>

    <h2>State championship cuts</h2>
    <p>Each LSC (the local USA Swimming region) sets its own qualifying times for its state championship, separate from B to AAAA. So far this site has one: <a href="/${BASE}kentucky/">Kentucky Swimming&rsquo;s 2026&ndash;2027 state cuts</a>, every event for 10 &amp; under, 11&ndash;12, 13&ndash;14 and Senior, with where each sits against the national ladder.</p>

    <h2>Common questions, one page each</h2>
    <ul>
      <li><a href="/${BASE}what-is-a-b-time/">What is a B time in swimming?</a></li>
      <li><a href="/${BASE}how-to-get-a-bb-time/">What is a BB time, and how do you get one?</a></li>
      <li><a href="/${BASE}what-is-an-a-time/">What is an A time?</a> &middot; <a href="/${BASE}what-is-an-aa-time/">AA</a> &middot; <a href="/${BASE}what-is-an-aaa-time/">AAA</a> &middot; <a href="/${BASE}what-is-an-aaaa-time/">AAAA</a></li>
      <li><a href="/${BASE}age-up-rules/">Age-up rules: which age group counts on meet day</a></li>
      <li><a href="/${BASE}scy-vs-lcm/">SCY vs LCM: why there are two sets of cuts</a></li>
      <li><a href="/cut-chaser/find-swim-times/">How to look up your swimmer&rsquo;s times</a></li>
      <li><a href="/cut-chaser/swim-time-converter/">Convert a time between yards and meters</a></li>
    </ul>
${appBlock(dir, 'Type a time off the results sheet and it shows the cut the swim makes and how far it is to the next one, judged by the swimmer&rsquo;s age on the day of the swim.')}
${sources({ pages: `pages ${coursePages('scy')} (short course yards) and ${coursePages('lcm')} (long course meters)` })}`;

  const faq = [
    {
      q: 'What are the USA Swimming motivational times?',
      a: 'They are six time standards, B, BB, A, AA, AAA and AAAA, that USA Swimming publishes for every age-group event as goals for young swimmers. The current set covers 2024&ndash;2028 and was revised in 2025 to add the 50 back, breast and fly for 13 and over.',
    },
    {
      q: 'Which is faster, B or AAAA?',
      a: `AAAA is the fastest and B the slowest. In the girls 10 &amp; under 50 yard free, B is ${cut(...ex, 'B')} and AAAA is ${cut(...ex, 'AAAA')}, ${gap([...ex, 'B'], [...ex, 'AAAA'])} apart.`,
    },
    {
      q: 'Are these the times for my LSC championship or Junior Olympics?',
      a: `No. Championship and invitational meets publish their own qualifying times in their meet announcement. These pages list USA Swimming&rsquo;s national motivational times; for Kentucky&rsquo;s state championship, see <a href="/${BASE}kentucky/">Kentucky swimming state cuts</a>.`,
    },
    {
      q: 'Can I print the motivational times for just one age group?',
      a: 'Yes. Pick the age, girls or boys, and yards or meters at the top of this page. Each chart is a one-page PDF with every individual event from B to AAAA and a blank column for your own best times. USA Swimming&rsquo;s own PDF, linked below, has every age group together, and relays.',
    },
    {
      q: 'Where do these numbers come from?',
      a: 'From USA Swimming&rsquo;s own PDF, dated 10/10/2025, linked from its time standards page. A script copies them from Cut Chaser&rsquo;s built-in table, and the site&rsquo;s build fails if any number differs.',
    },
  ];
  return page({
    dir,
    title: 'USA Swimming Motivational Times 2024–2028: Charts by Age | Cut Chaser',
    description: 'USA Swimming motivational times for every age group, B to AAAA, in yards and meters. Print a one-page chart for your swimmer, see the full tables, and learn what each level means.',
    h1: 'USA Swimming motivational times 2024&ndash;2028, B to AAAA',
    body,
    charts: true,
    faq,
    backHref: '/cut-chaser/',
    backLabel: 'Cut Chaser',
  });
}

// ---------------------------------------------------------------- table pages

/** Each page leads with a different event so no two pages read the same. */
const FOCUS = {
  '10U|F': '50 free',
  '10U|M': '50 back',
  '11-12|F': '100 free',
  '11-12|M': '100 breast',
  '13-14|F': '200 free',
  '13-14|M': '100 fly',
  '15-16|F': '100 back',
  '15-16|M': '200 im',
  '17-18|F': '100 breast',
  '17-18|M': '100 free',
};

function eventDiff(c, ag, g) {
  const prev = PREV_AGE[ag];
  if (!prev) {
    const missing = eventsOf(c, '11-12', g).filter((e) => !eventsOf(c, ag, g).includes(e));
    return `The ${COURSE_SHORT[c]} table has ${eventsOf(c, ag, g).length} events; distance free and the 200s of stroke (${list(missing.map(ev))}) start at 11&ndash;12.`;
  }
  const now = eventsOf(c, ag, g);
  const before = eventsOf(c, prev, g);
  const added = now.filter((e) => !before.includes(e));
  const dropped = before.filter((e) => !now.includes(e));
  const parts = [];
  if (added.length) parts.push(`adds ${list(added.map(ev))}`);
  if (dropped.length) parts.push(`drops ${list(dropped.map(ev))}, which has no motivational time from ${AGL(ag)} on`);
  return `The ${COURSE_SHORT[c]} table has ${now.length} events${parts.length ? `; compared with ${AGL(prev)}, it ${parts.join(' and ')}` : `, the same events as ${AGL(prev)}`}.`;
}

function tablePage(g, ag) {
  const dir = tableDir(g, ag);
  const other = g === 'F' ? 'M' : 'F';
  const focus = FOCUS[`${ag}|${g}`];
  const F = (c, lvl, plus) => (plus ? [c, ag, g, focus, lvl, plus] : [c, ag, g, focus, lvl]);
  const name = tableName(g, ag);
  const nextAg = NEXT_AGE[ag];
  const prevAg = PREV_AGE[ag];

  const ageLine = nextAg
    ? `At ${AGL(nextAg)} the A cut in the ${ev(focus)} (SCY) is ${cut('scy', nextAg, g, focus, 'A')}, ${gap(F('scy', 'A'), ['scy', nextAg, g, focus, 'A'])} faster than the ${cut('scy', ag, g, focus, 'A')} here. That is the drop an age-up asks for overnight.`
    : `This is the last age group: USA Swimming&rsquo;s age-group motivational times stop at 18, and Cut Chaser shows no national cut for a swimmer 19 or older. At 15&ndash;16 the A cut in the ${ev(focus)} (SCY) was ${cut('scy', prevAg, g, focus, 'A')}; here it is ${cut('scy', ag, g, focus, 'A')}, ${gap(['scy', prevAg, g, focus, 'A'], F('scy', 'A'))} faster.`;

  const borderline = F('scy', 'BB', 1);
  const body = `
    <p class="lede">These are USA Swimming&rsquo;s 2024&ndash;2028 age-group motivational times for <strong>${name.toLowerCase()}</strong>, as revised in 2025: every individual event, all six cuts from B to AAAA, in short course yards and long course meters. A swimmer uses this table at any meet where they are ${AGES_IN[ag]} on the first day.</p>

    <h2>At a glance</h2>
    <ul>
      <li>In the ${ev(focus)} (SCY), B is ${cut(...F('scy', 'B'))} and AAAA is ${cut(...F('scy', 'AAAA'))}: ${gap(F('scy', 'B'), F('scy', 'AAAA'))} from the bottom of the ladder to the top. In long course meters the same event runs from ${cut(...F('lcm', 'B'))} to ${cut(...F('lcm', 'AAAA'))}.</li>
      <li>${ageLine}</li>
      <li>The ${gl(other).toLowerCase()}&rsquo; A cut in the ${ev(focus)} (SCY) at this age is ${cut('scy', ag, other, focus, 'A')}, ${gap(F('scy', 'A'), ['scy', ag, other, focus, 'A'])} ${refCs(['scy', ag, other, focus, 'A']) < refCs(F('scy', 'A')) ? 'faster' : 'slower'} than the ${gl(g).toLowerCase()}&rsquo; ${cut(...F('scy', 'A'))} (<a href="/${tableDir(other, ag)}">${tableName(other, ag)} table</a>).</li>
      <li>${eventDiff('scy', ag, g)} ${eventDiff('lcm', ag, g)}</li>
    </ul>${cardLine(g, ag)}
${chartSection(g, ag)}

    <h2>Short course yards (SCY)</h2>
${standardsTable('scy', ag, g)}

    <h2>Long course meters (LCM)</h2>
${standardsTable('lcm', ag, g)}

    <h2>Reading the table</h2>
    <p>A swim makes a cut when it is equal to or faster than it. With a BB of ${cut(...F('scy', 'BB'))} in the ${ev(focus)}, a ${cut(...F('scy', 'BB'))} makes BB, but a ${time(borderline)} makes ${madeSpan(borderline, 'scy', ag, g, focus)}. Times only count against the table for the pool they were swum in: a yards swim never meets a meters cut (<a href="/${BASE}scy-vs-lcm/">SCY vs LCM</a>).</p>
    <p>A swimmer is in this age group for a whole meet if they are ${AGES_IN[ag]} on its first day, even if a birthday falls during it (USA Swimming rule 205.2.2; <a href="/${BASE}age-up-rules/">age-up rules</a>).${nextAg ? ` From the first meet that starts on or after the birthday that makes them ${nextAg.split('-')[0]}, the <a href="/${tableDir(g, nextAg)}">${tableName(g, nextAg)} table</a> applies.` : ''}</p>

    <h2>Other tables</h2>
    <ul>
      <li><a href="/${tableDir(other, ag)}">${tableName(other, ag)}</a></li>
${prevAg ? `      <li><a href="/${tableDir(g, prevAg)}">${tableName(g, prevAg)}</a></li>\n` : ''}${nextAg ? `      <li><a href="/${tableDir(g, nextAg)}">${tableName(g, nextAg)}</a></li>\n` : ''}      <li><a href="/${BASE}">Every age group, and what B to AAAA mean</a></li>
    </ul>
${appBlock(dir, `Set a swimmer&rsquo;s birthday and gender once, and every time typed in is checked against the right row of this table, with the gap to the next cut. When an age-up is close, it shows the ${nextAg ? `${tableName(g, nextAg)}` : 'new'} cuts ahead of time.`)}
${sources({ pages: `page ${pageOf('scy', ag, g)} (short course yards) and page ${pageOf('lcm', ag, g)} (long course meters)` })}`;

  const faq = [
    {
      q: `What is ${article('A')} A time in the ${ev(focus)} for ${name.toLowerCase()}?`,
      a: `${cut(...F('scy', 'A'))} in short course yards and ${cut(...F('lcm', 'A'))} in long course meters, under USA Swimming&rsquo;s 2024&ndash;2028 motivational standards. BB is ${cut(...F('scy', 'BB'))} (SCY) and AA is ${cut(...F('scy', 'AA'))} (SCY).`,
    },
    {
      q: `What is the fastest cut for ${name.toLowerCase()} in the ${ev(focus)}?`,
      a: `AAAA: ${cut(...F('scy', 'AAAA'))} in yards and ${cut(...F('lcm', 'AAAA'))} in meters. It is ${gap(F('scy', 'AAA'), F('scy', 'AAAA'))} faster than AAA in yards.`,
    },
    nextAg
      ? {
          q: `When does a swimmer move from ${AGL(ag)} to ${AGL(nextAg)}?`,
          a: `At the first meet that starts on or after the birthday. USA Swimming counts age on the first day of the meet for the whole meet (rule 205.2.2), so a swimmer who turns ${nextAg.split('-')[0]} on the Saturday of a Friday&ndash;Sunday meet still swims that meet as ${AGL(ag)}.`,
        }
      : {
          q: 'Are there motivational times after 18?',
          a: 'No. USA Swimming&rsquo;s age-group motivational standards end with 17&ndash;18. Older swimmers chase meet qualifying times instead, which each meet publishes.',
        },
  ];

  return page({
    dir,
    title: `${stripTags(name)} swim times: USA Swimming motivational standards B to AAAA (SCY & LCM) | Cut Chaser`,
    description: `USA Swimming’s 2024–2028 motivational times for ${stripTags(name).toLowerCase()}: every event, B, BB, A, AA, AAA and AAAA, in short course yards and long course meters, from USA Swimming’s own PDF.`,
    h1: `${name} swim time standards: B to AAAA`,
    body,
    charts: true,
    faq,
  });
}

// ---------------------------------------------------------------- level pages

function levelPage(lvl) {
  const L = LEVEL_PAGES[lvl];
  const dir = `${BASE}${L.slug}/`;
  const i = LEVELS.indexOf(lvl);
  const below = LEVELS[i - 1];
  const above = LEVELS[i + 1];

  const cutRows = AGE_GROUPS.map(
    (ag) =>
      `          <tr><td><a href="/${tableDir('F', ag)}">${AGL(ag)}</a></td>${['F', 'M']
        .flatMap((g) => ['50 free', '100 free'].map((e) => `<td class="num">${cut('scy', ag, g, e, lvl)}</td>`))
        .join('')}</tr>`,
  );

  // The step into this level (or, for B, out of it) in the 100 free, every age group.
  const [fromL, toL] = below ? [below, lvl] : [lvl, above];
  const stepRows = AGE_GROUPS.map(
    (ag) =>
      `          <tr><td>${AGL(ag)}</td>${['F', 'M']
        .map((g) => `<td class="num">${gap(['scy', ag, g, '100 free', fromL], ['scy', ag, g, '100 free', toL])}</td>`)
        .join('')}</tr>`,
  );

  // A worked example in a different event per level, from the app's standing().
  const EX = { B: ['10U', 'M', '50 fly'], BB: ['11-12', 'F', '50 back'], A: ['11-12', 'M', '100 free'], AA: ['13-14', 'F', '100 breast'], AAA: ['15-16', 'M', '200 free'], AAAA: ['13-14', 'F', '200 im'] }[lvl];
  const [eag, eg, eev] = EX;
  const near = ['scy', eag, eg, eev, lvl, 38];
  const exampleWho = `${eg === 'F' ? 'girl' : 'boy'} in the ${AGL(eag)} ${ev(eev)} (SCY)`;

  const body = `
    <p class="lede">${L.meaning}</p>
    <p>${L.use}</p>

    <h2>The ${lvl} cut in the 50 and 100 free</h2>
    <p>Short course yards, USA Swimming 2024&ndash;2028 motivational standards. Every other event is on the <a href="/${BASE}">full tables</a>.</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Age</th><th>Girls 50</th><th>Girls 100</th><th>Boys 50</th><th>Boys 100</th></tr></thead>
        <tbody>
${cutRows.join('\n')}
        </tbody>
      </table>
    </div>

    <h2>${below ? `How far ${lvl} is from ${below}` : `How far B is from BB`}</h2>
    <p>The drop from ${fromL} to ${toL} in the 100 yard free, for each age group:</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Age</th><th>Girls</th><th>Boys</th></tr></thead>
        <tbody>
${stepRows.join('\n')}
        </tbody>
      </table>
    </div>

    <h2>${lvl === 'BB' ? 'How to get a BB time' : `How to tell if a swim is ${article(lvl)} ${lvl}`}</h2>
    <ol>
      <li><strong>Find the right table.</strong> Use the swimmer&rsquo;s age on the first day of the meet (USA Swimming rule 205.2.2, see <a href="/${BASE}age-up-rules/">age-up rules</a>), their gender and the pool: yards and meters have separate cuts.</li>
      <li><strong>Compare the time with the ${lvl} cut for that one event.</strong> Equal or faster makes it. ${cut('scy', eag, eg, eev, lvl)} is ${article(lvl)} ${lvl} for a ${exampleWho}; ${time(near)} makes ${madeSpan(near, 'scy', eag, eg, eev)}, ${gap(near, ['scy', eag, eg, eev, lvl])} short.</li>
      <li><strong>Watch the gap, not just the label.</strong> ${lvl === 'BB' ? 'From a B, the BB is the drop in the table above. Where the time comes from is a question for the coach; the number tells you how much is left.' : `The table above shows how big the step to ${toL} is; knowing the hundredths left makes a goal you can plan around.`}</li>
      <li><strong>Check the meet&rsquo;s own rules</strong> before entering on a ${lvl}: meets set their own entry times and qualifying windows.</li>
    </ol>

    <h2>Related</h2>
    <ul>
${below ? `      <li><a href="/${BASE}${LEVEL_PAGES[below].slug}/">What is ${article(below)} ${below} time?</a></li>\n` : ''}${above ? `      <li><a href="/${BASE}${LEVEL_PAGES[above].slug}/">What is ${article(above)} ${above} time?</a></li>\n` : ''}      <li><a href="/${BASE}">B to AAAA in plain words, and every table</a></li>
    </ul>${cardLine()}
${appBlock(dir, `It shows ${lvl === 'AAAA' ? 'when a swim makes AAAA, and how far every other event is from it' : `the cut each swim makes and exactly how far it is to the next one, so the road to ${above ?? lvl} is a number, not a guess`}.`)}
${sources({ pages: `pages ${coursePages('scy')} (short course yards)` })}`;

  const g11 = ['scy', '11-12', 'F', '50 free', lvl];
  const b11 = ['scy', '11-12', 'M', '50 free', lvl];
  const faq = [
    {
      q: `What is ${article(lvl)} ${lvl} time for an 11&ndash;12 swimmer in the 50 free?`,
      a: `${cut(...g11)} for girls and ${cut(...b11)} for boys in short course yards, and ${cut('lcm', '11-12', 'F', '50 free', lvl)} and ${cut('lcm', '11-12', 'M', '50 free', lvl)} in long course meters.`,
    },
    below
      ? {
          q: `Is ${lvl} faster than ${below}?`,
          a: `Yes. The ladder runs B, BB, A, AA, AAA, AAAA from slowest to fastest. For 10 &amp; under girls in the 50 yard free, ${below} is ${cut('scy', '10U', 'F', '50 free', below)} and ${lvl} is ${cut('scy', '10U', 'F', '50 free', lvl)}.`,
        }
      : {
          q: 'Is there anything slower than a B?',
          a: `Not in USA Swimming&rsquo;s motivational table: B is the slowest cut. A swim slower than B has no national cut yet. For 10 &amp; under boys in the 50 yard free, B is ${cut('scy', '10U', 'M', '50 free', 'B')}.`,
        },
    {
      q: `Does ${article(lvl)} ${lvl} in one event count for others?`,
      a: `No. Every event, course and age group has its own ${lvl} cut, so a swimmer can be ${lvl} in one event and not another.`,
    },
  ];

  return page({ dir, title: L.title, description: L.description, h1: L.h1, body, faq });
}

// ---------------------------------------------------------------- age-up rules

function ageUpPage() {
  const dir = `${BASE}age-up-rules/`;
  // Worked examples: a Friday–Sunday meet, 13–15 February 2026.
  const meetStart = '2026-02-13';
  const meetSun = '2026-02-15';
  const birthSat = '2015-02-14'; // turns 11 on the Saturday
  const birthFri = '2015-02-13'; // turns 11 on the Friday
  const leap = '2016-02-29';
  const leapMeet = '2027-02-27';
  const ex = ['scy', '10U', 'F', '50 free', 'BB'];
  const in11 = ['scy', '11-12', 'F', '50 free'];

  const body = `
    <p class="lede">For a whole meet, a swimmer&rsquo;s age group is set by <strong>how old they are on the first day of that meet</strong>. A birthday during the meet changes nothing until the next meet.</p>

    <h2>The rule</h2>
    <p>From USA Swimming&rsquo;s 2026 Rules &amp; Regulations, article 205.2 (Eligibility):</p>
    <ul>
      <li><strong>205.2.1</strong>: &ldquo;Eligibility to compete in a particular age group shall be determined by the swimmer&rsquo;s date (not hour) of birth.&rdquo;</li>
      <li><strong>205.2.2</strong>: &ldquo;Age on the first day of the meet shall determine the swimmer&rsquo;s age for the entire meet.&rdquo;</li>
      <li><strong>102.7.4</strong> (postponed meets): a meet moved to a start date within 14 days of the original keeps the original first day for age; moved further out, the new first day counts.</li>
    </ul>

    <h2>Worked examples</h2>
    <p>A meet runs Friday ${formatDate(meetStart)} to Sunday ${formatDate(meetSun)}.</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Born</th><th>Age on day 1</th><th>Age group for the meet</th></tr></thead>
        <tbody>
          <tr><td>${formatDate(birthSat)} (turns 11 on the Saturday)</td><td>${ageSpan(birthSat, meetStart)}</td><td>${groupSpan(birthSat, meetStart)}, all weekend</td></tr>
          <tr><td>${formatDate(birthFri)} (turns 11 on the Friday)</td><td>${ageSpan(birthFri, meetStart)}</td><td>${groupSpan(birthFri, meetStart)}, all weekend</td></tr>
        </tbody>
      </table>
    </div>
    <p>The first swimmer is ${ageSpan(birthSat, meetSun)} by Sunday but still swims the whole meet as ${groupSpan(birthSat, meetStart)}, and their times are judged against the 10 &amp; under cuts. The second has a birthday on day 1, so is ${groupSpan(birthFri, meetStart)} from the first race.</p>
    <p>Leap-day birthdays: the rulebook does not mention them. Cut Chaser counts a 29 February birthday as falling on 1 March in other years, so a swimmer born ${formatDate(leap)} is ${ageSpan(leap, leapMeet)} at a meet starting ${formatDate(leapMeet)}. If it matters for a meet, ask the meet referee.</p>

    <h2>Why it matters: the cuts get faster overnight</h2>
    <p>Every target moves at once. A 10-year-old girl with a ${cut(...ex)} in the 50 yard free has a BB. The same time, swum at her first meet as an 11-year-old, makes ${madeSpan(ex, ...in11)} in the 11&ndash;12 table, where BB is ${cut(...in11, 'BB')}, ${gap(ex, [...in11, 'BB'])} faster.</p>
    <p>The full before-and-after for every event is on the age-group pages: <a href="/${tableDir('F', '10U')}">girls 10 &amp; under</a> &rarr; <a href="/${tableDir('F', '11-12')}">girls 11&ndash;12</a>, <a href="/${tableDir('M', '10U')}">boys 10 &amp; under</a> &rarr; <a href="/${tableDir('M', '11-12')}">boys 11&ndash;12</a>, and so on up to <a href="/${tableDir('F', '17-18')}">17&ndash;18</a>.</p>

    <h2>How Cut Chaser handles it</h2>
    <ul>
      <li>Each swim is judged against the age group for the date typed in for it. For a multi-day meet, the meet date stays filled in from swim to swim; use the meet&rsquo;s first day, which is the date the rule counts.</li>
      <li>The swimmer&rsquo;s current age group decides what to chase next.</li>
      <li>When a birthday that changes age group is within about four months, the home screen shows a heads-up with the new group&rsquo;s cuts, so the next season&rsquo;s targets are no surprise.</li>
      <li>After 18 there are no age-group motivational times, and the app shows no national cut.</li>
    </ul>${cardLine()}
${appBlock(dir, 'Enter the birthday once and it works out the age group for every swim and every meet date.')}
${sources({
  pages: 'for the cuts quoted on this page',
  extra: [`The rule: USA Swimming <a href="${RULEBOOK}">2026 Rules &amp; Regulations</a> (PDF), article 205.2 on PDF page 77 and article 102.7.4 on PDF page 36. Meets and LSCs can add rules of their own; the meet announcement wins.`],
})}`;

  const faq = [
    {
      q: 'Does a swimmer age up in the middle of a meet?',
      a: 'No. USA Swimming rule 205.2.2 says age on the first day of the meet is the swimmer&rsquo;s age for the entire meet, so a birthday on day 2 or 3 changes nothing until the next meet.',
    },
    {
      q: 'Is it age on the day of the race or the day of the meet?',
      a: 'The first day of the meet. For a single-day meet the two are the same.',
    },
    {
      q: 'What if the meet is postponed?',
      a: 'Under rule 102.7.4, a meet moved to start within 14 days of the original date keeps the original first day for ages. Moved further than that, the new first day counts.',
    },
    {
      q: 'Do times from the old age group still count?',
      a: `They stay on the swimmer&rsquo;s record, but cuts are checked against the age group at the meet where the time was swum. A ${cut(...ex)} 50 yard free that was BB at 10 is ${madeSpan(ex, ...in11)} against the 11&ndash;12 cuts.`,
    },
  ];

  return page({
    dir,
    title: 'Swimming age-up rules: which age group counts on meet day (USA Swimming 205.2) | Cut Chaser',
    description: 'USA Swimming counts a swimmer’s age on the first day of the meet for the whole meet. The rule, worked examples with birthdays mid-meet, postponed meets, and how the cuts change at an age-up.',
    h1: 'Age-up rules: which age group counts on meet day',
    body,
    faq,
  });
}

// ---------------------------------------------------------------- SCY vs LCM

function coursePage() {
  const dir = `${BASE}scy-vs-lcm/`;
  const ag = '11-12';
  const both = eventsOf('scy', ag, 'F').filter((e) => eventsOf('lcm', ag, 'F').includes(e));
  const yardsOnly = eventsOf('scy', ag, 'F').filter((e) => !both.includes(e));
  const metersOnly = eventsOf('lcm', ag, 'F').filter((e) => !both.includes(e));
  const rows = ['F', 'M'].map(
    (g) => `
    <h3>${gl(g)} 11&ndash;12, A cut</h3>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Event</th><th>SCY</th><th>LCM</th><th>LCM slower by</th></tr></thead>
        <tbody>
${both
  .map((e) => `          <tr><td>${ev(e)}</td><td class="num">${cut('scy', ag, g, e, 'A')}</td><td class="num">${cut('lcm', ag, g, e, 'A')}</td><td class="num">${gap(['lcm', ag, g, e, 'A'], ['scy', ag, g, e, 'A'])}</td></tr>`)
  .join('\n')}
        </tbody>
      </table>
    </div>`,
  );
  const im10 = eventsOf('scy', '10U', 'F').includes('100 im');

  const body = `
    <p class="lede"><strong>SCY</strong> is short course yards: a 25-yard pool. <strong>LCM</strong> is long course meters: a 50-meter pool. USA Swimming publishes a separate set of motivational cuts for each, because the same race is slower in the long pool: it is longer (a meter is longer than a yard), and there are half as many walls to turn and push off.</p>

    <h2>Which is which</h2>
    <ul>
      <li><strong>SCY</strong>, short course yards: 25 yards per length. Most US high school, college and winter club racing.</li>
      <li><strong>LCM</strong>, long course meters: 50 meters per length, the Olympic pool. Most US summer club racing.</li>
      <li><strong>SCM</strong>, short course meters: 25 meters per length. USA Swimming has a table for it too, and Cut Chaser carries it, but few US meets use it, so these pages show SCY and LCM.</li>
    </ul>

    <h2>The events are different too</h2>
    <p>Distance free is 500, 1000 and 1650 in yards and 400, 800 and 1500 in meters. In the 11&ndash;12 tables, yards alone have ${list(yardsOnly.map(ev))}; meters alone have ${list(metersOnly.map(ev))}.${im10 ? ' The 100 IM has a cut in yards through 11&ndash;12 and none in long course meters at any age.' : ''}</p>

    <h2>The same event, both courses</h2>
    <p>USA Swimming&rsquo;s A cuts for 11&ndash;12, from the same PDF:</p>
${rows.join('\n')}

    <h2>Can you convert a yards time to meters?</h2>
    <p>Only roughly. Our <a href="/cut-chaser/swim-time-converter/">swim time converter</a> gives an estimate and shows the published formula, but USA Swimming&rsquo;s motivational standards are published as separate tables, not as one table and a conversion factor. Cut Chaser never converts: a yards swim is checked only against yards cuts, and a meters swim against meters cuts. If a meet accepts converted times for entry, its meet announcement says so and says how.</p>${cardLine()}
${appBlock(dir, 'Each swim is logged with its course, so yards and meters times sit side by side without ever being mixed up, each with its own cut and gap.')}
${sources({ pages: `pages ${pageOf('scy', ag, 'F')} (short course yards) and ${pageOf('lcm', ag, 'F')} (long course meters) for the 11&ndash;12 rows` })}`;

  const faq = [
    {
      q: 'What does SCY mean in swimming?',
      a: 'Short course yards: races in a 25-yard pool. It is the usual course for US high school, college and winter club meets.',
    },
    {
      q: 'What does LCM mean in swimming?',
      a: 'Long course meters: races in a 50-meter pool, the size used at the Olympics. Many US clubs race long course in the summer.',
    },
    {
      q: 'Is long course slower than short course?',
      a: `Yes, and the cuts show it. The girls 11&ndash;12 A cut in the 100 free is ${cut('scy', ag, 'F', '100 free', 'A')} in yards and ${cut('lcm', ag, 'F', '100 free', 'A')} in meters, ${gap(['lcm', ag, 'F', '100 free', 'A'], ['scy', ag, 'F', '100 free', 'A'])} apart.`,
    },
    {
      q: 'Does a yards time count toward a long course cut?',
      a: 'Not in USA Swimming&rsquo;s motivational tables, and not in Cut Chaser. Each course has its own cuts.',
    },
  ];

  return page({
    dir,
    title: 'SCY vs LCM in swimming: short course yards vs long course meters cuts | Cut Chaser',
    description: 'What SCY and LCM mean, why USA Swimming publishes separate motivational times for each, which events differ, and the 11–12 A cuts side by side.',
    h1: 'SCY vs LCM: why a swimmer has two sets of cuts',
    body,
    faq,
  });
}

// ---------------------------------------------------------------- write

export function allPages() {
  for (const k of Object.keys(DATA.queries)) {
    if (k === 'times/' || k === 'tables') continue;
    if (![...Object.values(LEVEL_PAGES).map((l) => l.slug), 'age-up-rules', 'scy-vs-lcm'].includes(k)) throw new Error(`data: unknown page ${k}`);
  }
  return [
    hubPage(),
    ...AGE_GROUPS.flatMap((ag) => ['F', 'M'].map((g) => tablePage(g, ag))),
    ...LEVELS.map(levelPage),
    ageUpPage(),
    coursePage(),
  ];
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
  const charts = allCharts();
  for (const { path, pdf } of charts) writeFileSync(new URL(path, ROOT), pdf);
  console.log(`${BASE}  ${pages.length} pages, ${charts.length} PDF charts`);
}

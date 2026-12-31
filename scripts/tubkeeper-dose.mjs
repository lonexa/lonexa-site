/**
 * Generates the Tubkeeper dose guides:
 *
 *   tubkeeper/dose/index.html                    the hub, with a chart by tub size
 *   tubkeeper/dose/<job>/index.html              one page per job (5)
 *   tubkeeper/dose/<what>-<n>-gallon-hot-tub/    one page per tub size people search for
 *   assets/tubkeeper/chemistry.js               the app's chemistry, for the calculator
 *
 * Run it, then build.mjs (sitemap + the Play-link referrer check), then the test:
 *
 *   node scripts/tubkeeper-dose.mjs && node build.mjs && node --test scripts/tubkeeper-dose.test.mjs
 *
 * **Every dose on these pages is worked out by Tubkeeper's own code.**
 * scripts/tubkeeper/{chemistry,units,ranges}.ts are byte-for-byte copies of the
 * app's src/domain files (lonexa-tubkeeper). Do not edit
 * them here. When the app's copy changes, copy it over again and re-run this.
 * scripts/tubkeeper-dose.test.mjs fails if the copies drift from the app, or if
 * any number on any page differs from what the app's function returns.
 *
 * Each number on a page is wrapped in an element carrying the function name and
 * its arguments (data-fn, data-args), which is what the test re-computes.
 *
 * Which sizes get their own page is in data/tubkeeper-dose.json, with the real
 * search queries that justify each one. Like the ThriftWorth generator, this
 * only creates and overwrites files; delete a folder by hand if you drop a size.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

import * as chem from './tubkeeper/chemistry.ts';
import { CAPS, PRODUCTS, formatGrams } from './tubkeeper/chemistry.ts';
import { RANGES, SANITISER_RANGE, SOURCES as RANGE_SOURCES } from './tubkeeper/ranges.ts';

const ROOT = new URL('../', import.meta.url);
const DATA = JSON.parse(readFileSync(new URL('data/tubkeeper-dose.json', ROOT), 'utf8'));

const PLAY = 'https://play.google.com/store/apps/details?id=ai.lonexa.tubkeeper';
const playHref = (dir) =>
  `${PLAY}&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-')}`;

/** The tub sizes in the chart on the hub and job pages. */
const CHART_SIZES = [200, 250, 300, 350, 400, 450, 500, 600, 700];
/** Tubkeeper's own default tub (src/domain/defaults.ts). */
const APP_DEFAULT_GALLONS = 400;
/** Tubkeeper's default water temperature when none is typed (verdict.ts DEFAULT_TEMP_F). */
const TEMP_F = 100;
const CHECKED_LONG = (([y, m, d]) =>
  `${d}&nbsp;${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]}&nbsp;${y}`)(DATA.checked.split('-').map(Number));

// ---------------------------------------------------------------- helpers

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const typo = (s) => esc(s).replace(/'/g, '&rsquo;');
/** Lower-case the first letter of a product name, but leave "pH" alone. */
const lc = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
const ucFirst = (s) => s.replace(/^[a-z](?=[a-z])/, (c) => c.toUpperCase());
const pct = (s) => `${Math.round(s * 1000) / 10}%`;
const stripTags = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;/g, '’')
    .replace(/&ndash;/g, '–')
    .replace(/&rarr;/g, '→')
    .replace(/&deg;/g, '°')
    .replace(/&times;/g, '×')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Call one of the app's dose functions and remember how, so the test can repeat it. */
function dose(fn, args) {
  const d = chem[fn](args);
  if (!d) throw new Error(`${fn}(${JSON.stringify(args)}) gave no dose`);
  return { fn, args, d };
}
const attrs = ({ fn, args }, field) =>
  `data-fn="${fn}" data-args="${esc(JSON.stringify(args))}" data-field="${field}"`;

/** "8.1 g (0.29 oz)", the way the app's StepCard shows it. */
const amountText = (d) => `${formatGrams(d.grams)} (${d.ounces.toFixed(2)} oz)`;
const amount = (x) => `<span class="dose" ${attrs(x, 'amount')}>${esc(amountText(x.d)).replace(/ /g, '&nbsp;')}</span>`;
const grams = (x) => `<span class="dose" ${attrs(x, 'grams')}>${esc(formatGrams(x.d.grams)).replace(/ /g, '&nbsp;')}</span>`;
const side = (x, i = 0) => `<span ${attrs(x, `side${i}`)}>${typo(x.d.sideEffects[i])}</span>`;
const to = (x) => `<span ${attrs(x, 'to')}>${x.d.to}</span>`;
const working = (x) =>
  `<ol class="working" ${attrs(x, 'working')}>\n${x.d.working.map((l) => `      <li>${esc(l)}</li>`).join('\n')}\n    </ol>`;

// ---------------------------------------------------------------- the five jobs

const R = { cl: SANITISER_RANGE.chlorine, br: SANITISER_RANGE.bromine, ph: RANGES.ph, ta: RANGES.ta, ch: RANGES.ch };

/**
 * Each job: which app function, the three steps shown in every table, and the
 * words. `args(g, step)` must be exactly the call the app makes (verdict.ts).
 */
const JOBS = {
  chlorine: {
    slug: 'raise-chlorine-dichlor',
    sizeSlug: (g) => `chlorine-${g}-gallon-hot-tub`,
    product: PRODUCTS.dichlor,
    short: 'chlorine granules',
    fn: 'sanitiserDose',
    unit: 'ppm',
    steps: [1, 3, 5],
    stepLabel: (s) => `Raise free chlorine ${s} ppm`,
    args: (gallons, s, strength = PRODUCTS.dichlor.defaultStrength) => ({ gallons, sanitiser: 'chlorine', current: 0, target: s, strength }),
    example: (gallons) => ({ gallons, sanitiser: 'chlorine', current: 1, target: R.cl.aim, strength: PRODUCTS.dichlor.defaultStrength }),
    exampleWords: `a strip reads 1 ppm and Tubkeeper aims for ${R.cl.aim} ppm, the middle of the ${R.cl.low}&ndash;${R.cl.high} ppm target`,
    altStrength: 0.62,
    altWords: 'Some granules are the anhydrous kind, closer to 62% available chlorine',
    sizeTitle: (g) => `How much chlorine for a ${g} gallon hot tub`,
    sizeH1: (g) => `How much chlorine for a ${g} gallon hot tub`,
    title: 'How much chlorine granules (dichlor) to add to a hot tub',
    h1: 'How much chlorine granules to add to a hot tub',
    chartHead: '+1 ppm chlorine',
    hubStep: 1,
    cap: `Tubkeeper never aims past ${R.cl.high} ppm. CDC says to stay out of a hot tub above ${R.cl.ceiling} ppm free chlorine.`,
    intro: `Chlorine granules are sodium dichlor, the usual hot tub chlorine. Marquis Spas gives ${R.cl.low}&ndash;${R.cl.high} ppm free chlorine as the target, and CDC says at least ${R.cl.floor} ppm before a soak.`,
    why: 'Each ppm is one milligram of chlorine in every litre of water. So the dose is the rise you want, times the litres in your tub, divided by how much of the bag is chlorine.',
  },
  alkalinity: {
    slug: 'raise-alkalinity-baking-soda',
    sizeSlug: (g) => `baking-soda-${g}-gallon-hot-tub`,
    product: PRODUCTS.bicarb,
    short: 'baking soda',
    fn: 'alkalinityUpDose',
    unit: 'ppm',
    steps: [10, 20, 40],
    stepLabel: (s) => `Raise alkalinity ${s} ppm`,
    args: (gallons, s, strength = PRODUCTS.bicarb.defaultStrength) => ({ gallons, current: 40, target: 40 + s, strength }),
    example: (gallons) => ({ gallons, current: 70, target: R.ta.aim, strength: PRODUCTS.bicarb.defaultStrength }),
    exampleWords: `a strip reads 70 ppm and Tubkeeper aims for ${R.ta.aim} ppm, inside the ${R.ta.low}&ndash;${R.ta.high} ppm target`,
    capped: (gallons) => ({ gallons, current: 40, target: R.ta.aim, strength: PRODUCTS.bicarb.defaultStrength }),
    cappedWords: 'If it reads 40 ppm',
    sizeTitle: (g) => `How much baking soda for a ${g} gallon hot tub (alkalinity)`,
    sizeH1: (g) => `How much baking soda for a ${g} gallon hot tub`,
    title: 'How much baking soda to raise alkalinity in a hot tub',
    h1: 'How much baking soda to raise alkalinity in a hot tub',
    chartHead: '+10 ppm alkalinity',
    hubStep: 10,
    cap: `One dose raises alkalinity by ${CAPS.taUp} ppm at most. A bigger rise is split into rounds with a test between.`,
    intro: `Baking soda is sodium bicarbonate, the same chemical sold as alkalinity increaser. Marquis Spas gives ${R.ta.low}&ndash;${R.ta.high} ppm total alkalinity as the target.`,
    why: 'Alkalinity is read as ppm of calcium carbonate. Tubkeeper turns the rise into milliequivalents per litre, and each one takes 84 mg of bicarbonate per litre.',
  },
  'ph-down': {
    slug: 'lower-ph-dry-acid',
    sizeSlug: (g) => `ph-down-${g}-gallon-hot-tub`,
    product: PRODUCTS.dryAcid,
    short: 'pH down',
    fn: 'phDownDose',
    unit: 'pH',
    steps: [7.7, 7.8, 7.9],
    stepLabel: (s) => `pH ${s} &rarr; ${R.ph.aim}`,
    args: (gallons, s, strength = PRODUCTS.dryAcid.defaultStrength, ta = 100) => ({ gallons, ph: s, ta, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength }),
    example: (gallons) => ({ gallons, ph: 7.8, ta: 100, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength: PRODUCTS.dryAcid.defaultStrength }),
    exampleWords: `pH reads 7.8, alkalinity 100 ppm, the water is ${TEMP_F}&deg;F, and Tubkeeper aims for ${R.ph.aim}, the middle of the ${R.ph.low}&ndash;${R.ph.high} target`,
    capped: (gallons) => ({ gallons, ph: 8.2, ta: 100, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength: PRODUCTS.dryAcid.defaultStrength }),
    cappedWords: 'If pH reads 8.2',
    taSweep: 7.8,
    sizeTitle: (g) => `How much pH down for a ${g} gallon hot tub`,
    sizeH1: (g) => `How much pH down for a ${g} gallon hot tub`,
    title: 'How much pH down (dry acid) to add to a hot tub',
    h1: 'How much pH down to add to a hot tub',
    chartHead: 'pH 7.8 &rarr; 7.5',
    hubStep: 7.8,
    cap: `One dose moves pH by ${CAPS.phStep} at most. Higher than that, Tubkeeper splits it into rounds with a test between.`,
    intro: `pH down is dry acid, sodium bisulfate. Marquis Spas gives ${R.ph.low}&ndash;${R.ph.high} as the target pH; CDC&rsquo;s range for soaking is ${R.ph.floor.toFixed(1)}&ndash;${R.ph.ceiling.toFixed(1)}.`,
    why: 'pH is not like chlorine: how much acid it takes depends on how much alkalinity is holding the pH up. So Tubkeeper works it out from your alkalinity and water temperature too, which is why the tables below give the alkalinity they assume.',
  },
  'ph-up': {
    slug: 'raise-ph-soda-ash',
    sizeSlug: (g) => `ph-up-${g}-gallon-hot-tub`,
    product: PRODUCTS.sodaAsh,
    short: 'pH up',
    fn: 'phUpDose',
    unit: 'pH',
    steps: [7.3, 7.2, 7.1],
    stepLabel: (s) => `pH ${s} &rarr; ${R.ph.aim}`,
    args: (gallons, s, strength = PRODUCTS.sodaAsh.defaultStrength, ta = 100) => ({ gallons, ph: s, ta, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength }),
    example: (gallons) => ({ gallons, ph: 7.2, ta: 100, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength: PRODUCTS.sodaAsh.defaultStrength }),
    exampleWords: `pH reads 7.2, alkalinity 100 ppm, the water is ${TEMP_F}&deg;F, and Tubkeeper aims for ${R.ph.aim}`,
    capped: (gallons) => ({ gallons, ph: 6.9, ta: 100, cya: 0, tempF: TEMP_F, target: R.ph.aim, strength: PRODUCTS.sodaAsh.defaultStrength }),
    cappedWords: 'If pH reads 6.9',
    taSweep: 7.2,
    sizeTitle: (g) => `How much pH up for a ${g} gallon hot tub`,
    sizeH1: (g) => `How much pH up for a ${g} gallon hot tub`,
    title: 'How much pH up (soda ash) to raise pH in a hot tub',
    h1: 'How much pH up to add to a hot tub',
    chartHead: 'pH 7.2 &rarr; 7.5',
    hubStep: 7.2,
    cap: `One dose moves pH by ${CAPS.phStep} at most. Lower than that, Tubkeeper splits it into rounds with a test between.`,
    intro: `pH up is soda ash, sodium carbonate. Marquis Spas gives ${R.ph.low}&ndash;${R.ph.high} as the target pH. If alkalinity is low too, raise that first with baking soda: it moves pH up a little on its own, and Tubkeeper waits for it before working out a pH dose.`,
    why: 'How much soda ash it takes depends on how much alkalinity is in the water, and soda ash adds alkalinity as it goes. Tubkeeper works both out together, for the water temperature, so the tables below give the alkalinity they assume.',
  },
  calcium: {
    slug: 'raise-calcium-hardness',
    sizeSlug: (g) => `calcium-${g}-gallon-hot-tub`,
    product: PRODUCTS.calciumChloride,
    short: 'calcium hardness increaser',
    fn: 'hardnessUpDose',
    unit: 'ppm',
    steps: [10, 50, 100],
    stepLabel: (s) => `Raise calcium hardness ${s} ppm`,
    args: (gallons, s, strength = PRODUCTS.calciumChloride.defaultStrength) => ({ gallons, current: 50, target: 50 + s, strength }),
    example: (gallons) => ({ gallons, current: 120, target: R.ch.aim, strength: PRODUCTS.calciumChloride.defaultStrength }),
    exampleWords: `a strip reads 120 ppm and Tubkeeper aims for ${R.ch.aim} ppm, the middle of the ${R.ch.low}&ndash;${R.ch.high} ppm target`,
    capped: (gallons) => ({ gallons, current: 50, target: R.ch.aim, strength: PRODUCTS.calciumChloride.defaultStrength }),
    cappedWords: 'If it reads 50 ppm',
    altStrength: 0.94,
    altWords: 'Pellets of the anhydrous kind are closer to 94% calcium chloride',
    sizeTitle: (g) => `How much calcium hardness increaser for a ${g} gallon hot tub`,
    sizeH1: (g) => `How much calcium hardness increaser for a ${g} gallon hot tub`,
    title: 'How much calcium hardness increaser to add to a hot tub',
    h1: 'How much calcium hardness increaser to add to a hot tub',
    chartHead: '+10 ppm calcium',
    hubStep: 10,
    cap: `One dose raises hardness by ${CAPS.chUp} ppm at most. Nothing you add takes calcium out again; the way down is fresh water.`,
    intro: `Calcium hardness increaser is calcium chloride. Marquis Spas gives ${R.ch.low}&ndash;${R.ch.high} ppm as the target; soft water can be hard on a tub&rsquo;s parts.`,
    why: 'Hardness is read as ppm of calcium carbonate. Tubkeeper turns the rise into millimoles of calcium per litre; each one takes 111 mg of calcium chloride, divided by the strength on your label.',
  },
};

const JOB_ORDER = ['alkalinity', 'ph-down', 'ph-up', 'calcium', 'chlorine'];
const dirOfJob = (k) => `tubkeeper/dose/${JOBS[k].slug}/`;
const dirOfSize = (k, g) => `tubkeeper/dose/${JOBS[k].sizeSlug(g)}/`;
const hasSize = (k, g) => (DATA.sizes[k] || []).includes(g);

// ---------------------------------------------------------------- shared blocks

const SAFETY = `Add it, run the jets 15 minutes, test again.`;

function safetyBox(job) {
  return `
    <div class="safety">
      <p><strong>${SAFETY}</strong></p>
      <p>${job.cap} One product at a time, added the way its label says. Never put chemicals in the filter, and never mix two products, even dry.</p>
    </div>`;
}

function labelCaveat(job, g) {
  const p = job.product;
  let alt = '';
  if (job.altStrength) {
    const x = dose(job.fn, job.args(g, job.steps[1], job.altStrength));
    alt = ` ${job.altWords}: at ${pct(job.altStrength)}, the ${job.steps[1]}&nbsp;ppm rise in ${g} gallons takes ${amount(x)}.`;
  }
  return `
    <h2>Check the strength on your label</h2>
    <p>
      These amounts assume <strong>${pct(p.defaultStrength)} ${esc(p.strengthLabel)}</strong>, Tubkeeper&rsquo;s
      starting figure for ${typo(lc(p.name))}. Labels differ. A weaker product means more of it, a stronger one less:
      the dose scales with the percentage.${alt} Type your label&rsquo;s figure into the calculator below and it does the sum.
    </p>`;
}

function calculator(jobKey, g) {
  return `
    <h2 id="calculator">Calculator for any size</h2>
    <p>Change the tub size, your reading or your label&rsquo;s strength. It runs Tubkeeper&rsquo;s own dose code in your browser; nothing you type is sent anywhere or saved.</p>
    <form class="calc" id="calc" data-job="${jobKey}" data-gallons="${g}">
      <noscript><p>The calculator needs JavaScript. The tables above work without it.</p></noscript>
    </form>
    <script type="module" src="/assets/tubkeeper/dose-calc.js"></script>`;
}

function tubkeeperSection(dir) {
  return `
    <h2>Let the app do it from your test strip</h2>
    <p>
      <a href="/tubkeeper/">Tubkeeper</a> is our Android hot tub log. Tap in your strip readings and it checks each one
      against its target, puts the fixes in the right order (alkalinity, then pH, then calcium, then sanitizer) and
      works out every amount for your tub and your label, with the working shown, using the same code as this page.
      It works for chlorine or bromine tubs.
    </p>
    <p>
      Free to download, with no account and no ads; your log stays on your phone.
      <strong>Tubkeeper Pro is a one-time US$6.99 purchase</strong>, not a subscription, that adds the exact
      amount for every step and reminders when a test, a filter job or a drain is due.
    </p>
    <p style="margin-top:1.5rem">
      <a class="cta" href="${playHref(dir)}">Get Tubkeeper on Google Play &rarr;</a>
    </p>`;
}

const SOURCES_SECTION = `
    <h2>Sources</h2>
    <ul>
      <li>The doses: Tubkeeper&rsquo;s dose code (molar masses and label strengths, no brand&rsquo;s chart). It is checked against the industry rules of thumb: about 2.4 oz of dichlor per 10,000 gallons per 1 ppm, 1.4 lb of bicarbonate per 10,000 gallons per 10 ppm of alkalinity.</li>
      <li>Target ranges: <a href="${RANGE_SOURCES.marquisSanitiser.url}">${typo(RANGE_SOURCES.marquisSanitiser.title)}</a>, <a href="${RANGE_SOURCES.marquisPh.url}">pH</a>, <a href="${RANGE_SOURCES.marquisTa.url}">total alkalinity</a> and <a href="${RANGE_SOURCES.marquisCh.url}">total hardness</a>.</li>
      <li>Limits for soaking: <a href="${RANGE_SOURCES.cdc.url}">${typo(RANGE_SOURCES.cdc.title)}</a>.</li>
    </ul>`;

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

function page({ dir, title, description, h1, body, faq, backHref, backLabel }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="scripts/tubkeeper-dose.mjs from data/tubkeeper-dose.json (checked ${DATA.checked})">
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
      <a href="/tubkeeper/">Tubkeeper</a>
      <a href="/tubkeeper/dose/">Dose guides</a>
      <a href="/tubkeeper/privacy/">Privacy</a>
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
    <span>&copy; 2026 Lonexa LLC. No ads, no affiliate links. Not affiliated with, endorsed by or sponsored by Marquis Spas or any chemical brand.</span>
    <span>
      <a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;
      <a href="/tubkeeper/privacy/">Privacy</a> &nbsp;&middot;&nbsp;
      <a href="/tubkeeper/terms/">Terms</a>
    </span>
  </footer>
</div>

</body>
</html>
`;
}

// ---------------------------------------------------------------- tables

function stepTable(jobKey, g) {
  const job = JOBS[jobKey];
  const rows = job.steps.map((s) => {
    const x = dose(job.fn, job.args(g, s));
    return `          <tr><td>${job.stepLabel(s)}</td><td>${grams(x)}</td><td><span ${attrs(x, 'ounces')}>${x.d.ounces.toFixed(2)}</span>&nbsp;oz</td></tr>`;
  });
  const note = job.unit === 'pH' ? ` Alkalinity 100&nbsp;ppm, water ${TEMP_F}&deg;F, no cyanuric acid.` : '';
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>${g} gallons, ${pct(job.product.defaultStrength)} strength</th><th>Grams</th><th>Ounces</th></tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>${note ? `\n    <p class="small">${note.trim()}</p>` : ''}`;
}

/** pH only: the same pH move at four alkalinity readings. */
function taSweepTable(jobKey, g) {
  const job = JOBS[jobKey];
  const rows = [80, 100, 120, 140].map((ta) => {
    const x = dose(job.fn, job.args(g, job.taSweep, job.product.defaultStrength, ta));
    return `          <tr><td>${ta} ppm</td><td>${amount(x)}</td><td>${side(x)}</td></tr>`;
  });
  return `
    <p>The same move, pH ${job.taSweep} &rarr; ${R.ph.aim} in ${g} gallons, at four alkalinity readings:</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Alkalinity</th><th>${typo(job.short)}</th><th>Side effect</th></tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>`;
}

/** Every chart size for one job, step by step. */
function sizeChart(jobKey) {
  const job = JOBS[jobKey];
  const rows = CHART_SIZES.map((g) => {
    const cells = job.steps.map((s) => `<td>${grams(dose(job.fn, job.args(g, s)))}</td>`).join('');
    const label = hasSize(jobKey, g) ? `<a href="/${dirOfSize(jobKey, g)}">${g} gal</a>` : `${g} gal`;
    return `          <tr><td>${label}</td>${cells}</tr>`;
  });
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Tub</th>${job.steps.map((s) => `<th>${job.stepLabel(s).replace(/^Raise [a-z ]+ /, '+')}</th>`).join('')}</tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>`;
}

function relatedLinks(jobKey, g) {
  const items = [];
  for (const k of JOB_ORDER) {
    if (k === jobKey) continue;
    if (hasSize(k, g)) items.push(`<li><a href="/${dirOfSize(k, g)}">${typo(JOBS[k].sizeH1(g))}</a></li>`);
  }
  const others = (DATA.sizes[jobKey] || []).filter((x) => x !== g);
  if (others.length)
    items.push(`<li>Other sizes: ${others.map((x) => `<a href="/${dirOfSize(jobKey, x)}">${x}&nbsp;gal</a>`).join(', ')}</li>`);
  items.push(`<li><a href="/${dirOfJob(jobKey)}">${typo(JOBS[jobKey].h1)}, every size</a></li>`);
  items.push('<li><a href="/tubkeeper/dose/">All dose guides and the chart by tub size</a></li>');
  return `
    <h2>Related</h2>
    <ul>
      ${items.join('\n      ')}
    </ul>`;
}

// ---------------------------------------------------------------- FAQ per job

function faqFor(jobKey, g) {
  const job = JOBS[jobKey];
  const size = `${g} gallon`;
  const x1 = dose(job.fn, job.args(g, job.steps[0]));
  const x2 = dose(job.fn, job.args(g, job.steps[1]));
  const ex = dose(job.fn, job.example(g));
  const scale = {
    q: 'Why grams and not teaspoons?',
    a: `A spoonful of granules or powder weighs different amounts from one product to the next, and the label strength differs too, so Tubkeeper works in weight. A kitchen scale that reads to 1&nbsp;g is the easy way to measure it.`,
  };
  switch (jobKey) {
    case 'chlorine': {
      const br = dose('sanitiserDose', { gallons: g, sanitiser: 'bromine', current: 2, target: 5, strength: PRODUCTS.dichlor.defaultStrength });
      return [
        { q: `How much chlorine do I add to a ${size} hot tub?`, a: `With ${pct(PRODUCTS.dichlor.defaultStrength)} chlorine granules (dichlor), ${amount(x1)} raises free chlorine by 1&nbsp;ppm and ${amount(x2)} by 3&nbsp;ppm. From 1&nbsp;ppm up to Tubkeeper&rsquo;s aim of ${R.cl.aim}&nbsp;ppm is ${amount(ex)}. ${SAFETY}` },
        { q: `How much chlorine to shock a ${size} hot tub?`, a: `Tubkeeper does not work out a shock dose; follow the shock directions on your product&rsquo;s label. For scale, each 1&nbsp;ppm of free chlorine is ${amount(x1)} of ${pct(PRODUCTS.dichlor.defaultStrength)} granules in ${g} gallons, and CDC says to stay out of the water above ${R.cl.ceiling}&nbsp;ppm.` },
        { q: 'Can I use bleach or liquid chlorine instead?', a: 'This page is for chlorine granules (dichlor), the product Tubkeeper&rsquo;s dose code is built for, so it gives no bleach amount. Liquid chlorine is a different strength and does not add stabilizer.' },
        { q: 'I have a bromine tub. Does this work?', a: `Chlorine granules raise bromine quickly by turning the bromide already in the water back into bromine. From 2 to 5&nbsp;ppm bromine in ${g} gallons takes ${amount(br)} of granules, less than the same rise in chlorine.` },
        scale,
      ];
    }
    case 'alkalinity':
      return [
        { q: `How much baking soda do I add to a ${size} hot tub?`, a: `${amount(x1)} of baking soda raises total alkalinity by about 10&nbsp;ppm in ${g} gallons, and ${amount(x2)} by 20&nbsp;ppm. From 70 up to Tubkeeper&rsquo;s aim of ${R.ta.aim}&nbsp;ppm is ${amount(ex)}. ${SAFETY}` },
        { q: 'Is baking soda the same as alkalinity increaser?', a: 'Yes, if the label says sodium bicarbonate. Plain baking soda from the grocery store is the same chemical. Baking powder is not: it has other things in it, so do not use it.' },
        { q: 'Will baking soda raise my pH?', a: 'A little. It is mainly for alkalinity. To raise pH on its own, use soda ash (pH up) once alkalinity is in range.' },
        { q: 'How much can I add at a time?', a: `Tubkeeper raises alkalinity at most ${CAPS.taUp}&nbsp;ppm per dose, then asks for a test before the next.` },
        scale,
      ];
    case 'ph-down':
      return [
        { q: `How much pH down for a ${size} hot tub?`, a: `With alkalinity at 100&nbsp;ppm and the water at ${TEMP_F}&deg;F, ${amount(ex)} of dry acid takes ${g} gallons from pH 7.8 to ${R.ph.aim}. It takes more when alkalinity is higher and less when it is lower. ${SAFETY}` },
        { q: 'Why does the amount depend on my alkalinity?', a: 'Alkalinity is what holds pH steady, so the acid has to use some of it up before pH moves. Higher alkalinity, more acid for the same change. Fix alkalinity first, then pH.' },
        { q: 'Does pH down lower alkalinity too?', a: `Yes. For the ${g} gallon example above, the app&rsquo;s note: ${side(ex)}.` },
        { q: 'How much can I add at a time?', a: `Tubkeeper moves pH at most ${CAPS.phStep} per dose. If pH is higher than that above the target, it is split into rounds with a test between.` },
        scale,
      ];
    case 'ph-up':
      return [
        { q: `How much pH up for a ${size} hot tub?`, a: `With alkalinity at 100&nbsp;ppm and the water at ${TEMP_F}&deg;F, ${amount(ex)} of soda ash takes ${g} gallons from pH 7.2 to ${R.ph.aim}. ${SAFETY}` },
        { q: 'Should I use baking soda or soda ash to raise pH?', a: 'Soda ash raises pH a lot and alkalinity a little; baking soda raises alkalinity a lot and pH a little. If alkalinity is low, start with baking soda. If alkalinity is fine and only pH is low, use soda ash.' },
        { q: 'Does pH up raise alkalinity too?', a: `Yes. For the ${g} gallon example above, the app&rsquo;s note: ${side(ex)}.` },
        { q: 'How much can I add at a time?', a: `Tubkeeper moves pH at most ${CAPS.phStep} per dose, then asks for a test before the next.` },
        scale,
      ];
    case 'calcium':
      return [
        { q: `How much calcium hardness increaser for a ${size} hot tub?`, a: `With ${pct(PRODUCTS.calciumChloride.defaultStrength)} calcium chloride, ${amount(x1)} raises calcium hardness by 10&nbsp;ppm in ${g} gallons and ${amount(x2)} by 50&nbsp;ppm. From 120 up to Tubkeeper&rsquo;s aim of ${R.ch.aim}&nbsp;ppm is ${amount(ex)}. ${SAFETY}` },
        { q: 'What if my hardness is too high?', a: 'Nothing you add takes calcium out. Part-drain and top up with fresh water, or plan the next full drain sooner.' },
        { q: 'How much can I add at a time?', a: `Tubkeeper raises hardness at most ${CAPS.chUp}&nbsp;ppm per dose, then asks for a test before the next.` },
        scale,
      ];
  }
  throw new Error(jobKey);
}

// ---------------------------------------------------------------- size pages

function sizePage(jobKey, g) {
  const job = JOBS[jobKey];
  const dir = dirOfSize(jobKey, g);
  const ex = dose(job.fn, job.example(g));
  const [a, b, c] = job.steps.map((s) => dose(job.fn, job.args(g, s)));
  const faq = faqFor(jobKey, g);

  let lede;
  if (job.unit === 'pH') {
    lede = `For a ${g} gallon hot tub with alkalinity at 100&nbsp;ppm: ${amount(ex)} of ${typo(lc(job.product.name))} takes pH from ${ex.args.ph} to ${to(ex)}. Smaller or bigger moves are in the table, and the amount changes with your alkalinity, shown below.`;
  } else {
    const u = jobKey === 'chlorine' ? 'free chlorine' : jobKey === 'alkalinity' ? 'total alkalinity' : 'calcium hardness';
    lede = `For a ${g} gallon hot tub: ${amount(a)} of ${typo(job.short)} raises ${u} by ${job.steps[0]}&nbsp;ppm, ${amount(b)} by ${job.steps[1]}&nbsp;ppm and ${amount(c)} by ${job.steps[2]}&nbsp;ppm.`;
  }

  let capped = '';
  if (job.capped) {
    const cx = dose(job.fn, job.capped(g));
    capped = `
    <p>${job.cappedWords}, one dose stops short on purpose: ${amount(cx)} takes it to ${to(cx)}. Test again, then work out the next round.</p>`;
  }

  let extra = '';
  if (jobKey === 'chlorine') {
    extra = `
    <p>Dichlor also leaves stabilizer (cyanuric acid) behind. The app&rsquo;s note for the example above: ${side(ex)}. It builds up between drains, which is one reason to drain on schedule.</p>`;
  } else if (job.unit === 'pH') {
    extra = taSweepTable(jobKey, g);
  } else if (ex.d.sideEffects.length) {
    extra = `
    <p>The app&rsquo;s note: ${side(ex)}.</p>`;
  }

  const body = `    <p class="updated">Worked out by Tubkeeper&rsquo;s own dose code, ${CHECKED_LONG}.</p>

    <p class="lede">${lede}</p>
    <p>${job.intro}</p>

    <h2>The amounts for ${g} gallons</h2>${stepTable(jobKey, g)}

    <h2>A typical fix, with the working</h2>
    <p>Say ${job.exampleWords}. In ${g} gallons that is <strong>${amount(ex)}</strong>. ${job.why} Here is the working, line for line as the app shows it:</p>
    ${working(ex)}${capped}${extra}
${labelCaveat(job, g)}
${safetyBox(job)}
${calculator(jobKey, g)}
${tubkeeperSection(dir)}
${faqBlock(faq)}
${relatedLinks(jobKey, g)}
${SOURCES_SECTION}
`;

  const descNums = job.unit === 'pH'
    ? `${amountText(ex.d)} takes pH ${ex.args.ph} to ${ex.d.to} at 100 ppm alkalinity`
    : `${amountText(a.d)} per ${job.steps[0]} ppm, ${amountText(c.d)} for ${job.steps[2]} ppm`;
  return {
    dir,
    html: page({
      dir,
      title: `${job.sizeTitle(g)} | Tubkeeper`,
      description: `${job.sizeH1(g)}: ${descNums}. With the working, the label-strength check and a free calculator.`,
      h1: typo(job.sizeH1(g)),
      body,
      faq,
      backHref: `/${dirOfJob(jobKey)}`,
      backLabel: typo(ucFirst(job.short)),
    }),
  };
}

// ---------------------------------------------------------------- job pages

function jobPage(jobKey) {
  const job = JOBS[jobKey];
  const dir = dirOfJob(jobKey);
  const g = APP_DEFAULT_GALLONS;
  const ex = dose(job.fn, job.example(g));
  const faq = faqFor(jobKey, g).map((f, i) =>
    i === 0 ? { ...f, q: f.q.replace(`a ${g} gallon hot tub`, 'a hot tub').replace(`for a ${g} gallon`, 'for a') } : f,
  );
  faq[0].a = `It depends on your tub&rsquo;s gallons, the reading and the strength on your label. For a ${g} gallon tub: ${faq[0].a.replace(/^With /, 'with ')}`;

  const sizes = DATA.sizes[jobKey] || [];
  const body = `    <p class="updated">Worked out by Tubkeeper&rsquo;s own dose code, ${CHECKED_LONG}.</p>

    <p class="lede">${job.intro}</p>
    <p>The chart below gives the amount for each common tub size; the calculator under it does any size, reading and label.</p>

    <h2>By tub size</h2>
    <p>${pct(job.product.defaultStrength)} ${esc(job.product.strengthLabel)}.${job.unit === 'pH' ? ` Alkalinity 100&nbsp;ppm, water ${TEMP_F}&deg;F.` : ''} Grams; the size pages also give ounces.</p>${sizeChart(jobKey)}
${sizes.length ? `    <p>Size pages, with the working and the questions people ask: ${sizes.map((x) => `<a href="/${dirOfSize(jobKey, x)}">${x}&nbsp;gallons</a>`).join(', ')}.</p>` : ''}

    <h2>How the amount is worked out</h2>
    <p>${job.why}</p>
    <p>For Tubkeeper&rsquo;s default ${g} gallon tub, when ${job.exampleWords}, that is <strong>${amount(ex)}</strong>:</p>
    ${working(ex)}
    ${ex.d.sideEffects.length ? `<p>The app&rsquo;s note: ${side(ex)}.</p>` : ''}
${job.unit === 'pH' ? taSweepTable(jobKey, g) : ''}
${labelCaveat(job, g)}
${safetyBox(job)}
${calculator(jobKey, g)}
${tubkeeperSection(dir)}
${faqBlock(faq)}

    <h2>Other jobs</h2>
    <ul>
${JOB_ORDER.filter((k) => k !== jobKey).map((k) => `      <li><a href="/${dirOfJob(k)}">${typo(JOBS[k].h1)}</a></li>`).join('\n')}
      <li><a href="/tubkeeper/dose/">All dose guides</a></li>
    </ul>
${SOURCES_SECTION}
`;
  return {
    dir,
    html: page({
      dir,
      title: `${job.title}: amounts by gallons | Tubkeeper`,
      description: `${job.title}, for every common tub size from 200 to 700 gallons, with the working, the label-strength check and a free calculator.`,
      h1: typo(job.h1),
      body,
      faq,
      backHref: '/tubkeeper/dose/',
      backLabel: 'Dose guides',
    }),
  };
}

// ---------------------------------------------------------------- hub

function hubPage() {
  const dir = 'tubkeeper/dose/';
  const cols = JOB_ORDER.map((k) => [k, JOBS[k]]);
  const rows = CHART_SIZES.map((g) => {
    const cells = cols
      .map(([k, job]) => {
        const x = dose(job.fn, job.args(g, job.hubStep));
        return `<td>${hasSize(k, g) ? `<a href="/${dirOfSize(k, g)}">${grams(x)}</a>` : grams(x)}</td>`;
      })
      .join('');
    return `          <tr><td>${g} gal</td>${cells}</tr>`;
  });
  const g = APP_DEFAULT_GALLONS;
  const c3 = dose('sanitiserDose', JOBS.chlorine.args(g, 3));
  const t10 = dose('alkalinityUpDose', JOBS.alkalinity.args(g, 10));
  const faq = [
    { q: 'What order should I add hot tub chemicals in?', a: 'Alkalinity first, then pH, then calcium hardness, then sanitizer, one product at a time with a test between. Alkalinity changes how far a pH dose moves the water, which is why it goes first. Tubkeeper puts every test&rsquo;s fixes in that order.' },
    { q: 'How much chlorine do I put in my hot tub?', a: `It depends on your tub&rsquo;s gallons. For ${g} gallons, ${amount(c3)} of ${pct(PRODUCTS.dichlor.defaultStrength)} chlorine granules raises free chlorine by 3&nbsp;ppm. The chart has other sizes, and the target is ${R.cl.low}&ndash;${R.cl.high}&nbsp;ppm.` },
    { q: 'How much baking soda raises alkalinity in a hot tub?', a: `In ${g} gallons, ${amount(t10)} of baking soda raises total alkalinity by about 10&nbsp;ppm. The target is ${R.ta.low}&ndash;${R.ta.high}&nbsp;ppm.` },
    { q: 'Is there a free hot tub chemical calculator?', a: 'Yes, the calculator on this page is free, runs in your browser and sends nothing anywhere. Tubkeeper for Android is free to download and works from your test strip; Pro is a one-time US$6.99.' },
    { q: 'Why grams and not teaspoons?', a: 'A spoonful weighs different amounts from one product to the next, and label strengths differ, so Tubkeeper works in weight. A kitchen scale that reads to 1&nbsp;g is the easy way to measure it.' },
  ];

  const body = `    <p class="updated">Worked out by Tubkeeper&rsquo;s own dose code, ${CHECKED_LONG}.</p>

    <p class="lede">
      How much to add to a hot tub, by tub size. Readings are in ppm (parts per
      million, the number on your test strip). Every amount here is worked out by
      the same code as the Tubkeeper app, from the chemistry and your label&rsquo;s strength,
      for a tub rather than a pool scaled down.
    </p>

    <h2>Pick the job</h2>
    <ul>
${JOB_ORDER.map((k) => `      <li><a href="/${dirOfJob(k)}">${typo(JOBS[k].h1)}</a></li>`).join('\n')}
    </ul>
    <p>Do them in that order: alkalinity, pH, calcium, then chlorine. ${SAFETY}</p>
    <p>Bromine tub? Use the <a href="/tubkeeper/bromine-calculator/">bromine calculator</a>.</p>
    <p>Water past fixing? See <a href="/tubkeeper/how-often-to-change-hot-tub-water/">how often to change hot tub water</a>, by gallons and use.</p>

    <h2>Chart by tub size</h2>
    <p>Grams of each product for one small step, at Tubkeeper&rsquo;s starting label strengths. pH columns assume alkalinity 100&nbsp;ppm and water at ${TEMP_F}&deg;F. Tap an amount for that size&rsquo;s page.</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Tub</th>${cols.map(([, job]) => `<th>${job.chartHead}<br><small>${typo(job.short)}</small></th>`).join('')}</tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </div>
    <p class="small">Strengths: ${cols.map(([, job]) => `${typo(job.short)} ${pct(job.product.defaultStrength)}`).join(', ')}. Your label may differ; the calculator takes your figure.</p>

    <div class="safety">
      <p><strong>${SAFETY}</strong></p>
      <p>Tubkeeper caps each dose: pH moves at most ${CAPS.phStep}, alkalinity rises at most ${CAPS.taUp}&nbsp;ppm, hardness at most ${CAPS.chUp}&nbsp;ppm. One product at a time, never mixed. CDC says to stay out above ${R.cl.ceiling}&nbsp;ppm free chlorine or ${R.br.ceiling}&nbsp;ppm bromine.</p>
    </div>

    <h2 id="calculator">Calculator for any tub</h2>
    <p>Pick the job, then type your tub size, reading and label strength. It runs Tubkeeper&rsquo;s dose code in your browser; nothing is sent or saved.</p>
    <form class="calc" id="calc" data-job="" data-gallons="${g}">
      <noscript><p>The calculator needs JavaScript. The chart above works without it.</p></noscript>
    </form>
    <script type="module" src="/assets/tubkeeper/dose-calc.js"></script>
${tubkeeperSection(dir)}
${faqBlock(faq)}
${SOURCES_SECTION}
`;
  return {
    dir,
    html: page({
      dir,
      title: 'Hot tub chemical dose chart by gallons: chlorine, alkalinity, pH, calcium | Tubkeeper',
      description: 'How much chlorine granules, baking soda, pH down, pH up and calcium hardness increaser to add to a hot tub, by tub size from 200 to 700 gallons, with a free calculator.',
      h1: 'How much to add to your hot tub',
      body,
      faq,
      backHref: '/tubkeeper/',
      backLabel: 'Tubkeeper',
    }),
  };
}

// ---------------------------------------------------------------- write

export function allPages() {
  for (const k of Object.keys(DATA.sizes)) if (!JOBS[k]) throw new Error(`data: unknown job ${k}`);
  return [
    hubPage(),
    ...JOB_ORDER.map(jobPage),
    ...JOB_ORDER.flatMap((k) => (DATA.sizes[k] || []).map((g) => sizePage(k, g))),
  ];
}

/** The calculator's copy of the app's code: types stripped, imports pointed at the .js files, nothing else changed. */
export function browserChemistry(name = 'chemistry') {
  const ts = readFileSync(new URL(`scripts/tubkeeper/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'").replace(/[ \t]+$/gm, '');
  return `// Tubkeeper src/domain/${name}.ts with type annotations stripped by\n// scripts/tubkeeper-dose.mjs. Do not edit; edit the app and re-run it.\n${js}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pages = allPages();
  for (const { dir, html } of pages) {
    for (const needle of ['<!--', 'MAINTAINER', 'not published', 'undefined', 'NaN']) {
      if (html.includes(needle)) throw new Error(`${dir}: found ${JSON.stringify(needle)} in output`);
    }
    mkdirSync(new URL(dir, ROOT), { recursive: true });
    writeFileSync(new URL(`${dir}index.html`, ROOT), html);
  }
  writeFileSync(new URL('assets/tubkeeper/chemistry.js', ROOT), browserChemistry());
  writeFileSync(new URL('assets/tubkeeper/units.js', ROOT), browserChemistry('units')); // chemistry.js imports it
  console.log(`tubkeeper/dose/  ${pages.length} pages (hub + ${JOB_ORDER.length} jobs + ${pages.length - 1 - JOB_ORDER.length} sizes)`);
}

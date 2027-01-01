/**
 * The 'live' / 'not live' switch for an app's Google Play link.
 *
 * An app in build.mjs's APPS list may carry `play: 'live'` or
 * `play: 'not live'` (no setting means the build leaves its pages alone).
 * Changing that one word and running `npm run build` changes all of this
 * together, in either direction:
 *
 *   - the Play buttons on the app's own pages, and installUrl in their
 *     structured data;
 *   - the app's card on the homepage;
 *   - on a page with a play:robots region, whether search engines may index
 *     it, and with that whether the sitemap lists it;
 *   - on a free page that is public before the app is (openPages), the
 *     play:pitch region: empty until live, then the app, its page and its button.
 *
 * The pages stay hand-written. The build only fills the regions between
 * `<!-- play:NAME -->` and `<!-- /play:NAME -->`, so do not edit inside them.
 */

export const STATES = ['live', 'not live'];

/**
 * Package and homepage card for every app that has the switch, in card order.
 * `openPages` are always in search and never mention the app until it is live.
 */
export const SWITCHED = {
  'work-months': {
    pkg: 'ai.lonexa.workmonths',
    pages: ['work-months/', 'work-months/ssdi-2027-work-limits/', 'work-months/trial-work-month-log/', 'work-months/trial-work-month-counter/'],
    card: `A work tracker for people on SSDI or SSI: type each paycheck and see
        whether it is a trial work month, whether it is over the SGA limit, and
        an SSI estimate with every step shown. It is not a government app, and
        every result is an estimate; SSA decides. There is no account; your pay
        stays on the phone.`,
    links: [['/work-months/ssdi-2027-work-limits/', '2027 work limits']],
  },
  'rabbitry-calendar': {
    pkg: 'ai.lonexa.rabbitrycalendar',
    pages: ['rabbitry-calendar/'],
    card: `A breeding calendar for rabbit breeders: record a breeding once and get
        her palpation, nest box, due and weaning dates, with reminders that work
        in a barn with no signal. It checks a pair for shared ancestors and keeps
        three-generation pedigrees. There is no account; the herd book stays on
        the phone.`,
    links: [['/rabbitry-calendar/rabbit-gestation-calculator/', 'Rabbit gestation calculator']],
  },
  tallyvend: {
    pkg: 'ai.lonexa.tallyvend',
    pages: ['tallyvend/', 'tallyvend/collection-sheet/', 'tallyvend/vending-machine-profit-calculator/', 'tallyvend/vending-machine-contract-template/', 'tallyvend/where-to-put-a-vending-machine/'],
    card: `A vending route log for small operators: type the cash, the card sales
        and what you loaded at each stop, and see what every machine really made
        after product, card fees and the site owner&rsquo;s commission. There is
        no account; the route stays on the phone.`,
    links: [
      ['/tallyvend/vending-machine-profit-calculator/', 'Profit calculator'],
      ['/tallyvend/collection-sheet/', 'Printable collection sheet'],
    ],
  },
  'vest-ledger': {
    pkg: 'ai.lonexa.vestledger',
    pages: ['vest-ledger/', 'vest-ledger/espp-rsu-cost-basis-calculator/', 'vest-ledger/espp-rsu-cost-basis-turbotax/', 'vest-ledger/adjusted-cost-basis-etrade-fidelity-schwab/', 'vest-ledger/form-3922/'],
    card: `A cost basis tracker for ESPP and RSU shares: type each purchase or vest
        and see the corrected basis, the Form 8949 line for a sale, and the day
        each ESPP lot qualifies. It is not a government app and not tax advice;
        every figure is an estimate from what you type. There is no account; your
        lots stay on the phone.`,
    links: [['/vest-ledger/espp-rsu-cost-basis-calculator/', 'Cost basis calculator']],
  },
  'repair-count': {
    pkg: 'ai.lonexa.repaircount',
    pages: ['repair-count/', 'repair-count/dealership-has-had-my-car-for-a-month/', 'repair-count/lemon-law-by-state/'],
    card: `A repair log for a car that keeps going back to the dealer: count repair
        visits for each defect and days in the shop beside your state&rsquo;s lemon
        law numbers. It is not a government app and not legal advice; it counts
        what you type in. There is no account; the record stays on the phone.`,
    links: [['/repair-count/lemon-law-by-state/', 'Lemon law by state'], ['/repair-count/sources/', 'Official sources']],
  },
  'nanny-payday': {
    pkg: 'ai.lonexa.nannypayday',
    pages: ['nanny-payday/'],
    openPages: ['nanny-payday/nanny-tax-calculator/'],
    pitch: `<h2>Do this every payday</h2>
    <p>
      The weekly amount above is an average. <a href="/nanny-payday/">Nanny Payday</a>, our Android app, works out each paycheck from the hours you really paid: what to hand over, and what to keep for the IRS. It is free for one person. Pro is US$14.99 once, not a subscription.
    </p>`,
    card: `Paychecks for a nanny or caregiver you pay yourself: type the hours and see
        overtime, take-home pay and what to set aside for taxes. It is not a
        government app and not tax advice; it is a calculator. There is no account;
        pay records stay on the phone.`,
    links: [['/nanny-payday/nanny-tax-calculator/', 'Nanny tax calculator']],
  },
};

export const storeUrl = (pkg) => `https://play.google.com/store/apps/details?id=${pkg}`;

/** Pages whose campaign name isn't simply their path. */
const CAMPAIGNS = {
  'tallyvend/where-to-put-a-vending-machine/': 'tallyvend-locations',
  'daycare-dollars/is-daycare-tax-deductible/': 'daycare-dollars-deductible',
};
export const campaign = (dir) => CAMPAIGNS[dir] ?? (dir.replace(/\/$/, '').split('/').join('-') || 'home');

/**
 * The free tool pages made for communities and partners (scripts/tool-pages.mjs) and every
 * /embed/ calculator are counted apart: source lonexa-site, campaign ending in -calc.
 */
export const TOOL_PAGES = new Set([
  'trainee-hours/2027-fieldwork-checker/',
  'work-months/trial-work-month-counter/',
  'tubkeeper/bromine-calculator/',
  'maker-cost/tumbler-pricing-calculator/',
  'maker-cost/sticker-pricing-calculator/',
]);

/** The install referrer naming the page a Play link is on. `dir` is '' or 'a/b/'. */
export const playReferrer = (dir) => {
  const embed = dir.match(/^embed\/([^/]+)\/$/);
  const [source, medium, name] = embed ? ['lonexa-site', 'embed', `${embed[1]}-calc`]
    : TOOL_PAGES.has(dir) ? ['lonexa-site', 'web', `${campaign(dir)}-calc`]
      : ['lonexa.ai', 'web', campaign(dir)];
  return `&amp;referrer=utm_source%3D${source}%26utm_medium%3D${medium}%26utm_campaign%3D${name}`;
};

/**
 * Pages whose Play links open a version of the store page written for their readers.
 * Until that version exists, Google Play shows the app's normal page instead.
 */
export const LISTINGS = {
  'trainee-hours/bacb-2027-fieldwork-rules/': 'fieldwork-2027',
  'trainee-hours/fieldwork-log/': 'fieldwork-2027',
  'trainee-hours/2027-fieldwork-checker/': 'fieldwork-2027',
  'trainee-hours/supervision-percentage-calculator/': 'fieldwork-2027',
  'daycare-dollars/provider-statement/': 'year-end-statement',
  'daycare-dollars/fsa-receipt/': 'year-end-statement',
  'thriftworth/donation-record-sheet/': 'donation-log',
  'vest-ledger/adjusted-cost-basis-etrade-fidelity-schwab/': 'cost-basis',
  'vest-ledger/espp-rsu-cost-basis-calculator/': 'cost-basis',
  'booth-log/guides/': 'profit-per-hour',
  'booth-log/guides/craft-fair-profit-per-hour/': 'profit-per-hour',
  'booth-log/guides/how-much-can-you-make-at-a-craft-fair/': 'profit-per-hour',
  'booth-log/guides/is-a-craft-fair-worth-it/': 'profit-per-hour',
  'steady-increment/': 'free-gym-log',
  'steady-increment/4-week-progressive-overload-plan/': 'free-gym-log',
  'rabbitry-calendar/best-rabbit-breeding-app/': 'rabbit-pedigree',
  'rabbitry-calendar/rabbit-pedigree-template/': 'rabbit-pedigree',
  'cut-chaser/meet-mobile-alternative/': 'time-standards',
  'cut-chaser/find-swim-times/': 'time-standards',
  'cut-chaser/swim-cut-card/': 'time-standards',
  // A page with a button for more than one app names the version for each package.
  'tax-season/': {
    'ai.lonexa.vestledger': 'cost-basis',
    'ai.lonexa.daycaredollars': 'year-end-statement',
    'ai.lonexa.thriftworth': 'donation-log',
  },
};

/**
 * The version for one page. Two rules on top of the list: every national time standards page
 * uses Cut Chaser's (Kentucky's own cuts don't: that version is about the national ones), and
 * an /embed/ copy of a calculator uses its full page's. `pkg` only matters on a page with
 * buttons for more than one app.
 */
export const listingFor = (dir, pkg) => {
  const own = versionsFor(dir);
  return typeof own === 'object' ? own[pkg] : own;
};
const versionsFor = (dir) => {
  const embed = dir.match(/^embed\/([^/]+)\/$/);
  if (embed) {
    const page = Object.keys(LISTINGS).find((d) => d.replace(/\/$/, '').split('/').join('-') === embed[1]);
    return LISTINGS[page];
  }
  if (/^cut-chaser\/times\/(?!kentucky\/)/.test(dir)) return 'time-standards';
  return LISTINGS[dir];
};
export const playListing = (dir, pkg) => (listingFor(dir, pkg) ? `&amp;listing=${listingFor(dir, pkg)}` : '');

const button = (pkg, dir) =>
  `<a class="cta" href="${storeUrl(pkg)}${playListing(dir, pkg)}${playReferrer(dir)}">Get it on Google Play &rarr;</a>`;

/** What each region holds in each state. */
const REGIONS = {
  robots: { live: () => '', 'not live': () => '<meta name="robots" content="noindex">' },
  button: {
    live: button,
    'not live': () => 'The Android app is coming soon to Google Play; the link goes here the day it&rsquo;s live.',
  },
  closing: { live: button, 'not live': () => 'Coming soon to Google Play.' },
  pitch: {
    live: (pkg, dir, pitch) => `${pitch}\n    <p>${button(pkg, dir)}</p>`,
    'not live': () => '',
  },
};

/** Replace what is between a region's markers. Returns null when the region is not there. */
function fill(html, name, content) {
  const open = `<!-- ${name} -->`;
  const close = `<!-- /${name} -->`;
  const a = html.indexOf(open);
  const b = html.indexOf(close);
  if (a < 0 && b < 0) return null;
  if (a < 0 || b < a || html.indexOf(open, a + 1) >= 0 || html.indexOf(close, b + 1) >= 0) {
    throw new Error(`markers for "${name}" are unpaired or repeated`);
  }
  return html.slice(0, a + open.length) + content + html.slice(b);
}

export function checkState(app) {
  if (app.play === undefined) return;
  if (!STATES.includes(app.play)) {
    throw new Error(`${app.slug}: play is ${JSON.stringify(app.play)}; use 'live' or 'not live'`);
  }
  if (!SWITCHED[app.slug]) throw new Error(`${app.slug}: has a play setting but no entry in scripts/play-switch.mjs`);
}

/** One of an app's pages, in the app's current state. */
export function applyToPage(html, app, dir) {
  const { pkg, pitch } = SWITCHED[app.slug];
  let out = html;
  let links = 0;
  for (const [name, states] of Object.entries(REGIONS)) {
    const next = fill(out, `play:${name}`, states[app.play](pkg, dir, pitch));
    if (next === null) continue;
    out = next;
    if (name !== 'robots') links += 1;
  }
  if (!links) throw new Error(`${dir}: no play:button, play:closing or play:pitch region`);

  // JSON-LD cannot hold comments, so installUrl is keyed on the app's url line.
  if (out.includes('"@type": "SoftwareApplication"')) {
    out = out.replace(/\n  "installUrl": "[^"]*",/g, '');
    if (app.play === 'live') {
      const url = `  "url": "https://lonexa.ai/${app.slug}/",`;
      if (!out.includes(`\n${url}`)) throw new Error(`${dir}: no url line in its structured data`);
      out = out.replace(url, `${url}\n  "installUrl": "${storeUrl(pkg)}",`);
    }
  }
  return out;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function card(app) {
  const name = esc(app.storeName ?? app.name);
  const { card: text, links } = SWITCHED[app.slug];
  const all = [
    [`/${app.slug}/`, `About ${name}`],
    ...links,
    [`/${app.slug}/privacy/`, 'Privacy Policy'],
    [`/${app.slug}/terms/`, 'Terms of Service'],
  ];
  return `    <div class="product" style="margin-top:2rem">
      <div class="product-head">
        <h3><a href="/${app.slug}/">${name}</a></h3>
        <span class="status">Android &middot; On Google Play</span>
      </div>
      <p>
        ${text}
      </p>
      <div class="doclinks">
${all.map(([href, label]) => `        <a href="${href}">${label}</a>`).join('\n')}
      </div>
    </div>
`;
}

/** The homepage, with a card for every switched app that is live and none for the rest. */
export function applyToHome(html, apps) {
  const live = Object.keys(SWITCHED)
    .map((slug) => apps.find((a) => a.slug === slug))
    .filter((a) => a?.play === 'live');
  const out = fill(html, 'play:cards', live.length ? `\n${live.map(card).join('\n')}    ` : '');
  if (out === null) throw new Error('index.html: no play:cards region');
  return out;
}

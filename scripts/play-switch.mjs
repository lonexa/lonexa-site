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
 *     it, and with that whether the sitemap lists it.
 *
 * The pages stay hand-written. The build only fills the regions between
 * `<!-- play:NAME -->` and `<!-- /play:NAME -->`, so do not edit inside them.
 */

export const STATES = ['live', 'not live'];

/** Package and homepage card for every app that has the switch, in card order. */
export const SWITCHED = {
  'work-months': {
    pkg: 'ai.lonexa.workmonths',
    pages: ['work-months/', 'work-months/ssdi-2027-work-limits/'],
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
    links: [],
  },
  tallyvend: {
    pkg: 'ai.lonexa.tallyvend',
    pages: ['tallyvend/', 'tallyvend/collection-sheet/'],
    card: `A vending route log for small operators: type the cash, the card sales
        and what you loaded at each stop, and see what every machine really made
        after product, card fees and the site owner&rsquo;s commission. There is
        no account; the route stays on the phone.`,
    links: [['/tallyvend/collection-sheet/', 'Printable collection sheet']],
  },
  'vest-ledger': {
    pkg: 'ai.lonexa.vestledger',
    pages: ['vest-ledger/'],
    card: `A cost basis tracker for ESPP and RSU shares: type each purchase or vest
        and see the corrected basis, the Form 8949 line for a sale, and the day
        each ESPP lot qualifies. It is not a government app and not tax advice;
        every figure is an estimate from what you type. There is no account; your
        lots stay on the phone.`,
    links: [],
  },
  'repair-count': {
    pkg: 'ai.lonexa.repaircount',
    pages: ['repair-count/'],
    card: `A repair log for a car that keeps going back to the dealer: count repair
        visits for each defect and days in the shop beside your state&rsquo;s lemon
        law numbers. It is not a government app and not legal advice; it counts
        what you type in. There is no account; the record stays on the phone.`,
    links: [['/repair-count/sources/', 'Official sources']],
  },
};

export const storeUrl = (pkg) => `https://play.google.com/store/apps/details?id=${pkg}`;

/** The install referrer naming the page a Play link is on. `dir` is '' or 'a/b/'. */
export const playReferrer = (dir) =>
  `&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${dir.replace(/\/$/, '').split('/').join('-') || 'home'}`;

const button = (pkg, dir) =>
  `<a class="cta" href="${storeUrl(pkg)}${playReferrer(dir)}">Get it on Google Play &rarr;</a>`;

/** What each region holds in each state. */
const REGIONS = {
  robots: { live: () => '', 'not live': () => '<meta name="robots" content="noindex">' },
  button: {
    live: button,
    'not live': () => 'The Android app is coming soon to Google Play; the link goes here the day it&rsquo;s live.',
  },
  closing: { live: button, 'not live': () => 'Coming soon to Google Play.' },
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
  const { pkg } = SWITCHED[app.slug];
  let out = html;
  let links = 0;
  for (const [name, states] of Object.entries(REGIONS)) {
    const next = fill(out, `play:${name}`, states[app.play](pkg, dir));
    if (next === null) continue;
    out = next;
    if (name !== 'robots') links += 1;
  }
  if (!links) throw new Error(`${dir}: no play:button or play:closing region`);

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

function card(app) {
  const { card: text, links } = SWITCHED[app.slug];
  const all = [
    [`/${app.slug}/`, `About ${app.name}`],
    ...links,
    [`/${app.slug}/privacy/`, 'Privacy Policy'],
    [`/${app.slug}/terms/`, 'Terms of Service'],
  ];
  return `    <div class="product" style="margin-top:2rem">
      <div class="product-head">
        <h3><a href="/${app.slug}/">${app.name}</a></h3>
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

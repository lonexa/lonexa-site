/**
 * Generates thriftworth/goodwill-donation-receipt/index.html from
 * data/goodwill-donation-receipts.json. Run it, then build.mjs:
 *
 *   node scripts/thriftworth-goodwill-receipts.mjs && node build.mjs
 *
 * Every row was read on that Goodwill's own website on its `checked` date. Never
 * copy a row from a directory. A site that will not open, or refuses automated
 * reading, is "not-confirmed" and links its homepage. Never fill in its form.
 *
 * The state picker (assets/thriftworth/goodwill-finder.js) only hides sections;
 * without JavaScript the page is the whole list.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DISCLAIMER } from './thriftworth/sources.ts';

const ROOT = new URL('../', import.meta.url);
const DATA = JSON.parse(readFileSync(new URL('data/goodwill-donation-receipts.json', ROOT), 'utf8'));
const DIR = 'thriftworth/goodwill-donation-receipt/';
const URL_ = `https://lonexa.ai/${DIR}`;
const PLAY = `https://play.google.com/store/apps/details?id=ai.lonexa.thriftworth&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3D${DIR.replace(/\/$/, '').split('/').join('-')}`;
const APP = 'Donation Value Guide &amp; Tracker';
const BLANK_LINES = 20;

const IRS = {
  p526: 'https://www.irs.gov/publications/p526',
  ack: 'https://www.irs.gov/charities-non-profits/charitable-organizations/charitable-contributions-written-acknowledgments',
  sub: 'https://www.irs.gov/charities-non-profits/substantiating-charitable-contributions',
  tc506: 'https://www.irs.gov/taxtopics/tc506',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&rsquo;');
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

const STATUS = {
  digital: ['Digital receipt', 'Open receipt page'],
  paper: ['Paper receipt at drop-off', 'See what it says'],
  'not-stated': ['Not stated', 'Go to its website'],
  'not-confirmed': ['Not confirmed', 'Go to its homepage'],
};

const states = Object.entries(DATA.states)
  .map(([code, name]) => ({ code, name, id: slug(name), rows: DATA.goodwills.filter((g) => g.states.includes(code)).sort((a, b) => a.name.localeCompare(b.name)) }))
  .filter((s) => s.rows.length)
  .sort((a, b) => a.name.localeCompare(b.name));
const missing = Object.entries(DATA.states).filter(([code]) => !DATA.goodwills.some((g) => g.states.includes(code))).map(([, name]) => name);
const dates = DATA.goodwills.map((g) => g.checked).sort();
const [first, last] = [dates[0], dates.at(-1)];
const checked = first === last ? day(first) : `${day(first)} to ${day(last)}`;

function row(g) {
  const [label, action] = STATUS[g.status];
  const how = g.how ?? (g.status === 'not-stated' ? 'We found nothing about receipts on the pages we read. Ask when you donate.' : 'We could not read its site. Ask when you donate.');
  const area = g.area ? `Serves ${/^(The|Six|Five|Eight|Parts|All|Central|Northern|Southern|Eastern|Western|South-central|Southeast(ern)?|Southwestern|Northwest|Northeast|North central|Far) /.test(g.area) ? g.area[0].toLowerCase() + g.area.slice(1) : g.area}` : 'Area not confirmed';
  return `        <li class="gw">
          <h4>${esc(g.name)}</h4>
          <p class="gw-area">${esc(area)}.</p>
          <p><span class="gw-status gw-${g.status}">${label}</span> ${esc(how)}</p>
          <p><a href="${esc(g.url)}">${action}<span class="sr"> for ${esc(g.name)}</span></a> <span class="gw-checked">Checked ${day(g.checked)}</span></p>
        </li>`;
}

const lost = (kind) => DATA.lost.filter((x) => x.kind === kind);
const said = (x) => `      <li><strong>${esc(x.name)}:</strong> ${esc(x.says)} <a href="${esc(x.url)}">Its page</a>.</li>`;

const faq = [
  ['How do I get a donation receipt from Goodwill?', 'Ask the attendant when you drop off, before you leave. Some regional Goodwills also email one or offer a form on their site. Each regional Goodwill runs its own receipts, so use the page for the one you gave to.'],
  ['Can I get a Goodwill receipt after I donated?', 'Sometimes. Some regional Goodwills have an online form or donation account. Others give a receipt only on the day. Choose your state above to see what yours says.'],
  ['Will Goodwill write the value on my receipt?', 'Don’t expect it. Several regional Goodwills say they can’t set a value, and that the donor does. Keep your own list of what you gave and what each item was worth.'],
  ['Is this an official Goodwill page?', 'No. Lonexa LLC made it and is not affiliated with Goodwill. We can’t issue, look up or replace a receipt.'],
];
const faqLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, null, 2);

const title = 'Goodwill donation receipt: find your state’s receipt page';
const description = `Each regional Goodwill handles its own donation receipts. Choose your state to find yours: ${DATA.goodwills.length} Goodwills, their receipt pages, and what to do about a lost receipt.`;

const blank = Array.from({ length: BLANK_LINES }, (_, i) => `          <tr${i > 2 ? ' class="print-only"' : ''}><td></td><td></td><td></td><td></td><td></td></tr>`).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- GENERATED by scripts/thriftworth-goodwill-receipts.mjs from
     data/goodwill-donation-receipts.json. Do not edit this file. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${URL_}">

<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${URL_}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/thriftworth/goodwill-finder.css">

<script type="application/ld+json">
${faqLd}
</script>
<script src="/assets/thriftworth/goodwill-finder.js" defer></script>
</head>
<body class="clear-labels">

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
      <a href="/thriftworth/">Donation tracker</a>
      <a href="#lost">Lost receipt</a>
      <a href="#irs">IRS rules</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner receipt-page">
    <a class="backlink" href="/thriftworth/">&larr; ${APP}</a>
    <h1>Goodwill donation receipt: find your regional Goodwill</h1>
    <p class="lede"><strong>Each regional Goodwill handles its own receipts, so choose your state.</strong> Then open the page for the Goodwill you gave to.</p>

    <form class="calc gw-picker" id="gw-picker" hidden>
      <label for="gw-state">Your state</label>
      <select id="gw-state">
        <option value="">Choose a state</option>
${states.map((s) => `        <option value="${s.id}">${s.name}</option>`).join('\n')}
      </select>
      <button type="button" id="gw-all" aria-pressed="false">Show every state</button>
      <p class="small" id="gw-count" aria-live="polite"></p>
    </form>

    <p class="small">Lonexa is not affiliated with Goodwill Industries International or any regional Goodwill. We can&rsquo;t issue, look up or replace a receipt.</p>

    <nav class="gw-jump" id="gw-jump" aria-label="States">
      ${states.map((s) => `<a href="#${s.id}">${s.name}</a>`).join('\n      ')}
    </nav>

    <h2 id="finder">Goodwill receipt pages by state</h2>
    <details class="gw-key">
      <summary>What the labels mean</summary>
      <ul>
        <li><strong>Digital receipt:</strong> its site offers one online: by email, in an account, or as a form to download.</li>
        <li><strong>Paper receipt at drop-off:</strong> its site says you get one when you donate, and offers none online that we found.</li>
        <li><strong>Not stated:</strong> the pages we read don&rsquo;t say how you get one.</li>
        <li><strong>Not confirmed:</strong> we couldn&rsquo;t open its site, or it blocks automated reading. The link is its homepage.</li>
      </ul>
      <p>Some downloads are blank forms you fill in yourself. The IRS rules below say a receipt comes from the charity, so ask at the drop-off too.</p>
    </details>
    <div id="gw-list">
${states.map((s) => `    <section class="gw-state" id="${s.id}">
      <h3>${s.name}</h3>
      <ul>
${s.rows.map(row).join('\n')}
      </ul>
    </section>`).join('\n')}
    </div>
    <p>Checked ${checked}, on each Goodwill&rsquo;s own website. ${missing.length ? `<strong>Missing: ${missing.join(' and ')}.</strong> We couldn&rsquo;t confirm its Goodwill from an official page. ` : ''}We also found no working website for the Goodwills based in ${esc(DATA.noWebsite.slice(0, -1).join('; '))}; and ${esc(DATA.noWebsite.at(-1))}. For those, or if you aren&rsquo;t sure which Goodwill covers you, use <a href="${DATA.locator}">Goodwill Industries International&rsquo;s locator</a>.</p>

    <h2 id="lost">Lost your receipt?</h2>
    <p><strong>There may be no replacement.</strong> Some regional Goodwills say they can&rsquo;t reissue one, and a few have a way to get a copy. Here is what their own sites say.</p>
    <h3>They say no</h3>
    <ul>
${lost('no').map(said).join('\n')}
    </ul>
    <h3>They describe a way, with limits</h3>
    <ul>
${lost('limited').map(said).join('\n')}
    </ul>
    <h3>They keep no copy</h3>
    <ul>
${lost('no-copy').map(said).join('\n')}
    </ul>
    <p>If yours isn&rsquo;t listed, search your email for its name, then call the store where you gave. Have the date and a list of what you donated ready. Nothing in writing? See <a href="/thriftworth/goodwill-donation-without-receipt/">how much you can claim without a receipt</a>.</p>

    <h2 id="irs">What a receipt should show</h2>
    <p><strong>Not tax advice, and not a government site.</strong> These points come from four irs.gov pages we read on ${day(DATA.irsRead)}. Publication 526 was the edition for 2025 returns.</p>
    <ul class="source-list">
      <li><strong>Deduction under $250:</strong> get and keep a receipt from the charity. It should show the charity&rsquo;s name and address, the date and place you gave, and a reasonably detailed description of the items. <a href="${IRS.p526}">${IRS.p526}</a></li>
      <li><strong>No one there to give a receipt,</strong> such as an unattended drop site: the IRS accepts your own reliable written records. For clothing and household items, they must also include the condition, the fair market value and how you worked it out. <a href="${IRS.p526}">${IRS.p526}</a></li>
      <li><strong>A single gift of $250 or more:</strong> you need a written acknowledgment from the charity. It must name the charity, describe what you gave (not its value), and say whether you got anything in return. <a href="${IRS.ack}">${IRS.ack}</a></li>
      <li><strong>Get that acknowledgment in time:</strong> by the day you file that year&rsquo;s return or the return&rsquo;s due date with extensions, whichever is earlier. <a href="${IRS.p526}">${IRS.p526}</a></li>
      <li><strong>Asking for it is up to you.</strong> The IRS says the donor is responsible for requesting it. <a href="${IRS.sub}">${IRS.sub}</a></li>
      <li><strong>More than $500 for donated goods:</strong> Form 8283 goes with your return. Over $5,000 for an item or group of similar items, you generally need an appraisal too. <a href="${IRS.tc506}">${IRS.tc506}</a></li>
      <li><strong>You have to itemize</strong> on Schedule A to deduct donated goods. The deduction that starts in 2026 for people who don&rsquo;t itemize covers cash gifts only. <a href="${IRS.tc506}">${IRS.tc506}</a></li>
    </ul>

    <h2 id="list">Free blank donation list to print</h2>
    <p>Fill it in as you pack and keep it with the receipt. It prints on one US Letter page with ${BLANK_LINES} lines.</p>
    <p class="gw-print"><button type="button" id="gw-print" hidden>Print the blank list</button></p>
    <noscript><p>To print it, use your browser&rsquo;s Print command. Only the list prints.</p></noscript>
    <div class="blank-list" id="blank-list">
      <p class="blank-title">Itemized donation list</p>
      <p class="blank-label"><strong>Personal record. Not a receipt from the charity.</strong></p>
      <p class="blank-name"><span>Name</span><span>Tax year</span></p>
      <table>
        <thead><tr><th scope="col">Date</th><th scope="col">Place</th><th scope="col">Item</th><th scope="col">Condition</th><th scope="col">Value ($)</th></tr></thead>
        <tbody>
${blank}
        </tbody>
        <tfoot><tr><th scope="row" colspan="4">Total</th><td></td></tr></tfoot>
      </table>
      <p class="blank-foot">You decide each value. Keep this with the charity&rsquo;s receipt. Not tax advice. Free from ${URL_.replace('https://', '')}</p>
    </div>
    <p>Want to type it in and have it add up? Use our <a href="/thriftworth/donation-record-sheet/">donation record sheet</a>. For values, see the <a href="/thriftworth/value/">donation value guide</a>.</p>

    <h2 id="app">Keep the next receipt on your phone</h2>
    <p><a href="/thriftworth/">${APP}</a> is our Android app. Once installed, it is called ThriftWorth on your phone. Take a photo of each receipt and it stays in the app, even if you clear your camera roll. Logging and photos are free. A one-time purchase adds the tax-time PDFs.</p>
    <p>It suggests a value for each item from the Salvation Army Donation Value Guide, and you can change it. It can&rsquo;t get a receipt from Goodwill for you. Lonexa is not affiliated with Goodwill or The Salvation Army.</p>
    <p style="margin-top:1.5rem"><a class="cta" href="${PLAY}">Get it on Google Play &rarr;</a></p>
    <p class="small">${esc(DISCLAIMER)}</p>

    <section id="faq">
    <h2>Questions</h2>
${faq.map(([q, a]) => `    <h3>${esc(q)}</h3>\n    <p>${esc(a)}</p>`).join('\n')}
    </section>
    <p>Moving from ItsDeductible? See the <a href="/thriftworth/itsdeductible-alternative/">replacements compared</a>.</p>
  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. Not affiliated with, endorsed by or sponsored by Goodwill Industries or The Salvation Army.</span>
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

mkdirSync(new URL(DIR, ROOT), { recursive: true });
writeFileSync(new URL(`${DIR}index.html`, ROOT), html.replace(/’/g, '&rsquo;').replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, a, b, c) => a + b.replace(/&rsquo;/g, '’') + c));
console.log(`${DIR}  ${DATA.goodwills.length} Goodwills, ${states.length} states counting DC, missing: ${missing.join(', ') || 'none'}`);

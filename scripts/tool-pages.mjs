/**
 * Makes the free tool pages added for the communities and partners we answer:
 *
 *   trainee-hours/2027-fieldwork-checker/      work-months/trial-work-month-counter/
 *   tubkeeper/bromine-calculator/              maker-cost/tumbler-pricing-calculator/
 *   maker-cost/sticker-pricing-calculator/
 *
 *   node scripts/tool-pages.mjs && node build.mjs
 *
 * One layout for all of them, so the questions on a page and the questions in its
 * structured data are the same text, and every amount in the words is worked out
 * here by the calculator's own code. scripts/tool-pages.test.mjs checks the pages.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { priceSticker } from '../assets/maker-cost/sticker.js';
import { priceTumbler } from '../assets/maker-cost/tumbler.js';
import { usd } from '../assets/maker-cost/typed.js';
import { BROMIDE_OZ_PER_100_GAL, BROMIDE_PPM, CDC_HIGH, CDC_LOW, bromideOunces, bromine } from '../assets/tubkeeper/bromine.js';
import { playListing, playReferrer, storeUrl } from './play-switch.mjs';
import { RULES as TH, SOURCES as BACB } from './trainee-hours/rules.ts';
import { DISCLAIMER as WM_DISCLAIMER, RULES as WM, SOURCES as SSA } from './work-months/rules.ts';

const ROOT = new URL('../', import.meta.url);
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&times;/g, '×').replace(/&divide;/g, '÷').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const a = (href, label) => `<a href="${href}">${label}</a>`;
const field = (id, label, value, extra = '') => `<div class="calc-field"><label for="${id}">${label}</label><input id="${id}" name="${id.slice(2)}" type="text" inputmode="decimal" value="${value}"${extra}></div>`;
const table = (head, body) => `<div class="table-wrap"><table>
      <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>
${body.map((r) => `        <tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
      </tbody>
    </table></div>`;
const dollars = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;

const APPS = {
  'trainee-hours': { name: 'Trainee Hours', pkg: 'ai.lonexa.traineehours', footer: 'Not affiliated with, endorsed by or sponsored by the Behavior Analyst Certification Board.' },
  'work-months': { name: 'Work Months', pkg: 'ai.lonexa.workmonths', footer: 'Not legal or benefits advice. Not affiliated with, endorsed by or connected to the Social Security Administration.' },
  tubkeeper: { name: 'Tubkeeper', pkg: 'ai.lonexa.tubkeeper', footer: 'Always follow the label on your own product.' },
  'maker-cost': { name: 'Craft Cost Pricing Calculator', pkg: 'ai.lonexa.makercost', footer: 'Not affiliated with Etsy, Inc.' },
};

// ------------------------------------------------------------------ examples

export const TUMBLER = { blank: '9.50', epoxyPrice: '45.00', epoxyPack: '32', epoxy: '1.5', decor: '1.75', pack: '2.25', started: '6', sold: '5', hours: '3', rate: '15', markup: '50', market: '45' };
export const STICKER = { vinylPrice: '14.99', vinylPack: '20', lamPrice: '15.99', lamPack: '20', ink: '0.35', sheets: '10', per: '6', bad: '3', hours: '1.5', rate: '15', mail: '1.25', price: '3.50', packSize: '5', packPrice: '15.00' };
export const BROMINE = { gallons: '400', now: '2', aim: '5', strength: '56' };

const t = priceTumbler(TUMBLER);
const tOne = priceTumbler({ ...TUMBLER, started: '1', sold: '1', hours: '1.5' });
const tPerfect = priceTumbler({ ...TUMBLER, sold: '6' });
const tTen = priceTumbler({ ...TUMBLER, started: '12', sold: '10', hours: '5' });
const s = priceSticker(STICKER);
const b = bromine(BROMINE);
const [y26, y27] = [WM[2026], WM[2027]];
const [sup, con] = [TH['2027'].supervised, TH['2027'].concentrated];

// --------------------------------------------------------------------- pages

export const PAGES = [
  {
    app: 'trainee-hours',
    dir: 'trainee-hours/2027-fieldwork-checker/',
    title: '2027 BCBA fieldwork checker: does your month meet the rules?',
    desc: 'Type one month of BCBA fieldwork and check it against the five 2027 monthly rules: hours, supervision, observation minutes and group supervision. Free, no sign-up.',
    h1: '2027 BCBA fieldwork checker',
    js: '/assets/trainee-hours/rules-checker.js',
    disclaimer: 'Trainee Hours is not affiliated with, endorsed by or sponsored by the Behavior Analyst Certification Board (BACB). BCBA and BACB are the BACB&rsquo;s marks, used here only to say which requirements the page checks.',
    lede: `Under the 2027 rules, a month counts when it has <strong>${sup.monthMinMinutes / 60} to ${sup.monthMaxMinutes / 60} hours</strong>, <strong>5% supervised</strong> (7.5% for concentrated), <strong>${sup.minObservationMinutes} minutes of observation</strong> with a client (${con.minObservationMinutes} for concentrated), and <strong>no more than half</strong> of the supervision in a group. Type your month to check it.`,
    form: `<form class="calc" id="rules-check" autocomplete="off">
      <div class="calc-fields">
        <div class="calc-field"><label for="r-type">Fieldwork type</label><select id="r-type" name="type"><option value="supervised">Supervised fieldwork</option><option value="concentrated">Concentrated supervised fieldwork</option></select></div>
        ${field('r-total', 'All hours this month', '100')}
        ${field('r-supervised', 'Of those, supervised hours', '5')}
        ${field('r-group', 'Of those, in a group', '2')}
        ${field('r-observed', 'Minutes observed with a client', '45')}
      </div>
      <details>
        <summary>Check my total so far too</summary>
        <div class="calc-fields">
        ${field('r-soFar', 'All fieldwork hours so far', '')}
        ${field('r-unrestricted', 'Of those, unrestricted hours', '')}
        </div>
      </details>
      <div class="calc-out" id="rules-out" aria-live="polite"></div>
      <noscript><p>The checker needs JavaScript. The table below works without it.</p></noscript>
    </form>
    <p class="small">The starting numbers are an example. If more than one supervisor signs a form for the month, check each one&rsquo;s hours separately (${a(BACB.handbook, 'BCBA Handbook, p.&nbsp;16')}). Nothing you type is sent or saved.</p>`,
    body: `<h2>The five monthly rules for 2027</h2>
    ${table(['Rule', 'Supervised', 'Concentrated'], [
      ['Fewest hours in a month', `${sup.monthMinMinutes / 60}`, `${con.monthMinMinutes / 60}`],
      ['Most hours in a month', `${sup.monthMaxMinutes / 60}`, `${con.monthMaxMinutes / 60}`],
      ['Supervised share', `${sup.supervisionPermille / 10}%`, `${con.supervisionPermille / 10}%`],
      ['Observed with a client', `${sup.minObservationMinutes} minutes in total`, `${con.minObservationMinutes} minutes in total`],
      ['Group supervision', 'Half of supervised time at most', 'Half of supervised time at most'],
    ])}
    <p>All five are on page 2 of the ${a(BACB.req2027, 'BACB&rsquo;s 2027 requirements')}. Over your whole fieldwork you also need ${sup.totalHours.toLocaleString('en-US')} hours (${con.totalHours.toLocaleString('en-US')} concentrated), with at least ${sup.unrestrictedMinPermille / 10}% in unrestricted activities.</p>
    <h2>What changed from 2022</h2>
    <ul>
      <li><strong>Observation is timed.</strong> One short observation used to be enough. Now the minutes have to add up, across as many visits as you like.</li>
      <li><strong>The monthly limit is higher,</strong> 160 hours instead of 130.</li>
      <li><strong>Concentrated supervision dropped</strong> from 10% to 7.5%.</li>
      <li><strong>There is no minimum number of contacts.</strong> It was 4 a month, or 6 for concentrated (${a(BACB.newsletter2022, 'BACB newsletter, March 2022, p.&nbsp;4')}).</li>
    </ul>
    <p>Every number side by side, with its page: ${a('/trainee-hours/bacb-2027-fieldwork-rules/', 'the 2022 and 2027 rules compared')}.</p>
    <h2>Check every month without retyping it</h2>
    <p>${a('/trainee-hours/', 'Trainee Hours')} is our free Android app. Log each session and it runs these same checks for you, month by month, and shows what is still missing while there is time to fix it. No account and no ads. Pro is US$9.99 once, for printable sheets, CSV export and more than one supervisor.</p>`,
    faq: [
      ['Do the 2027 rules apply to hours I did in 2026?', `Yes, if you apply on or after January 1, 2027. The BACB goes by when you apply, not when you did the hours (${a(BACB.transition, 'BACB transition guidance, pp.&nbsp;1&ndash;2')}).`],
      ['What if a month misses one rule?', `Concentrated hours can&rsquo;t be adjusted, so the month doesn&rsquo;t count (${a(BACB.documentingFaq, 'BACB, Documenting Fieldwork')}). For supervised fieldwork, the BACB says hours can be adjusted but hasn&rsquo;t published how with the 2027 figures. Ask your supervisor before you count it.`],
      ['Can I split the 60 minutes of observation?', `Yes. The BACB calls it cumulative, so several shorter observations in the same month add up (${a(BACB.req2027, '2027 requirements, p.&nbsp;2')}).`],
      ['How many supervised hours do I need for 100 hours of fieldwork?', 'Five hours for supervised fieldwork, or seven and a half for concentrated. The supervised hours are part of the 100.'],
    ],
    sources: [[BACB.req2027, '2027 BCBA Requirements (updated 02/2026)'], [BACB.transition, 'Guidance for Meeting the BCBA Requirements During the 2027 Transition (updated 01/2026)'], [BACB.handbook, 'BCBA Handbook (updated 11/2026)'], [BACB.newsletter2022, 'BACB Newsletter, March 2022'], [BACB.documentingFaq, 'Documenting Fieldwork: Helpful Answers to Your FAQs (updated April 2026)']],
    read: 'The BACB&rsquo;s own documents, last read 25&nbsp;December&nbsp;2026. If anything here disagrees with bacb.com, bacb.com is right.',
  },
  {
    app: 'work-months',
    dir: 'work-months/trial-work-month-counter/',
    title: 'Trial work month counter for SSDI, 2026 and 2027 amounts',
    desc: `Type what you earned each month and see which months count as SSDI trial work months, and how many of the 9 you have used. Uses ${dollars(y27.twpCents)} for 2027.`,
    h1: 'Trial work month counter',
    js: '/assets/work-months/counter.js',
    disclaimer: WM_DISCLAIMER,
    lede: `On SSDI, a month is a trial work month when you earn <strong>more than ${dollars(y27.twpCents)} before taxes in 2027</strong>, or more than ${dollars(y26.twpCents)} in 2026. You get <strong>nine</strong> in any 60 months in a row (${a(SSA.oactTwp, 'ssa.gov')}). Type your months to count yours.`,
    form: `<form class="calc" id="twp-form" autocomplete="off">
      <div class="twp-head"><span>Month worked</span><span>Earned ($)</span><span>Hours, if self-employed</span></div>
      <div id="twp-lines"></div>
      <button type="button" class="calc-more" id="twp-more">Add 12 earlier months</button>
      <div class="calc-out" id="twp-out" aria-live="polite"></div>
      <noscript><p>The counter needs JavaScript. The amounts below work without it.</p></noscript>
    </form>
    <p class="small">From a job, type pay before taxes, for the month you did the work. If you&rsquo;re self-employed, type what is left after business expenses. Nothing you type is sent or saved.</p>`,
    body: `<h2>The amount for each year</h2>
    ${table(['Year', 'A month counts over'], Object.values(WM).sort((x, y) => y.year - x.year).map((r) => [String(r.year), dollars(r.twpCents)]))}
    <p>Each month is checked against its own year (${a(SSA.oactTwp, 'ssa.gov, Trial Work Period')}). Earning exactly the amount doesn&rsquo;t count: it has to be more. If you&rsquo;re self-employed, a month also counts when you work more than 80 hours in the business (${a(SSA.redBookTwp, 'SSA Red Book')}).</p>
    <h2>What happens at nine</h2>
    <p>During the trial work period you get your full SSDI payment however much you earn, as long as you report your work and still have a disabling impairment (${a(SSA.redBookTwp, 'Red Book')}). After the ninth month, a 36-month period starts. In it you are paid for months at or under the SGA limit, which is ${dollars(y27.sgaCents)} in 2027, or ${dollars(y27.sgaBlindCents)} if you are blind (${a(SSA.redBookEpe, 'Red Book')}; ${a(SSA.factSheet2027, '2027 fact sheet')}).</p>
    <p>This page isn&rsquo;t legal or benefits advice. A benefits counselor can check your count for free: ${a(SSA.ticketHelp, 'find one through Ticket to Work')}.</p>
    <h2>Keep the count as you go</h2>
    <p>This page forgets your months when you close it. ${a('/work-months/', 'Work Months')}, our free Android app, keeps them: type each paycheck and it updates the same count. No account and no ads. Pro is US$4.99 once, for more than one employer, work expenses and a printable chart. Prefer paper? Print the ${a('/work-months/trial-work-month-log/', 'trial work month log')}.</p>`,
    faq: [
      ['How much can I earn in a trial work month in 2027?', `There is no top limit. More than ${dollars(y27.twpCents)} before taxes uses up one of your nine months, and your SSDI payment continues (${a(SSA.redBookTwp, 'Red Book')}).`],
      ['Do the nine months have to be in a row?', `No. They count whenever nine fall inside any 60 months in a row (${a(SSA.oactTwp, 'ssa.gov')}).`],
      ['Does the count reset?', 'Older months drop off once they are more than 60 months back, but only until you reach nine. After that the trial work period is over.'],
      ['Do I still have to report my work?', `Yes. This counter reports nothing. Here is ${a('/work-months/ssdi-2027-work-limits/#report-wages', 'how to report your wages')} to Social Security.`],
    ],
    sources: [[SSA.oactTwp, 'Trial work amount for each year; nine months in a rolling 60'], [SSA.factSheet2027, '2026 and 2027 amounts'], [SSA.redBookTwp, 'Trial work period and the 80-hour rule'], [SSA.redBookEpe, 'The 36 months after it'], [SSA.pomsWhenPaid, 'Pay counted by when the work was done'], [SSA.ticketHelp, 'Free help with working while on benefits']],
    read: 'All from the Social Security Administration, last read in December 2026. If anything here disagrees with ssa.gov, ssa.gov is right.',
  },
  {
    app: 'tubkeeper',
    dir: 'tubkeeper/bromine-calculator/',
    title: 'Hot tub bromine calculator: how much to add by gallons',
    desc: 'How much sodium bromide to add after a refill, and how much chlorine shock brings low bromine back up, for your hot tub’s gallons. Free calculator and chart.',
    h1: 'Hot tub bromine calculator',
    js: '/assets/tubkeeper/bromine.js',
    lede: `After a refill, add <strong>half an ounce of sodium bromide for every 100 gallons</strong>: ${bromideOunces(400)} oz for a 400 gallon tub. Then keep bromine at <strong>${CDC_LOW} to ${CDC_HIGH} ppm</strong>, CDC&rsquo;s range. If a reading is low, this works out how many chlorine granules bring it back.`,
    form: `<form class="calc" id="bromine-calc" autocomplete="off">
      <div class="calc-fields">
        ${field('b-gallons', 'Tub size (US gallons)', BROMINE.gallons)}
        ${field('b-now', 'Bromine now (ppm)', BROMINE.now)}
        ${field('b-aim', 'Aim for (ppm)', BROMINE.aim)}
        ${field('b-strength', 'Granules: available chlorine on the label (%)', BROMINE.strength)}
      </div>
      <div class="calc-out" id="bromine-out" aria-live="polite"></div>
      <noscript><p>The calculator needs JavaScript. The chart below works without it.</p></noscript>
    </form>
    <div class="safety">
      <p><strong>Never mix chlorine and bromine products dry</strong>, or put both in the same scoop, floater or container. Add one to the water, run the jets, then deal with the next. Your product&rsquo;s label has the last word.</p>
    </div>`,
    body: `<h2>Chart by tub size</h2>
    ${table(['Tub', 'Sodium bromide after a refill', 'Granules for +1 ppm bromine', 'Granules for +3 ppm'], [200, 250, 300, 350, 400, 450, 500].map((g) => {
      const up = (n) => bromine({ gallons: String(g), now: '2', aim: String(2 + n), strength: '56' });
      const one = bromine({ gallons: String(g), now: '4', aim: '5', strength: '56' }).dose;
      const three = up(3).dose;
      return [`${g} gal`, `${bromideOunces(g)} oz`, `${one.grams.toFixed(1)} g (${one.ounces.toFixed(2)} oz)`, `${three.grams.toFixed(1)} g (${three.ounces.toFixed(2)} oz)`];
    }))}
    <p class="small">Granules are dichlor at 56% available chlorine. A kitchen scale that shows tenths of a gram measures these better than a spoon.</p>
    <h2>How bromine works in a hot tub</h2>
    <ol>
      <li><strong>Build a reserve.</strong> Sodium bromide doesn&rsquo;t clean the water by itself. It sits there as bromide, waiting. The label rate of half an ounce per 100 gallons gives about ${BROMIDE_PPM} ppm (${a('https://simplifiedpools.com/shop/sirona-spa-care-sodium-bromide/', 'Sirona Spa Care label, quoted by Simplified Pools')}). Do it once each time you refill.</li>
      <li><strong>Wake it up.</strong> A shock, either chlorine granules or a non-chlorine shock, turns bromide into bromine. One ppm of chlorine makes about 2.25 ppm of bromine, which is why the doses above look small.</li>
      <li><strong>Hold it there.</strong> Tablets in a floater add a little all the time. Open the floater more if the reading keeps dropping, less if it climbs.</li>
    </ol>
    <p>Marquis Spas gives ${a('https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/testing-sanitizer-levels', '4 to 6 ppm')} as the target for tablets and granules. CDC says ${a('https://www.cdc.gov/healthy-swimming/safety/what-you-can-do-to-stay-healthy-in-hot-tubs.html', '4 to 8 ppm')}, and above 8 to talk to the owner or operator before getting in.</p>
    <p>pH or alkalinity off too? Fix those first with the ${a('/tubkeeper/dose/', 'dose chart by gallons')}.</p>
    <h2>Do this from every test strip</h2>
    <p>${a('/tubkeeper/', 'Tubkeeper')}, our free Android app, has a bromine setting. Tap in the strip and it works out each amount for your tub and your label, in the right order, and remembers when you last changed the water.</p>`,
    faq: [
      ['How much sodium bromide do I add to a hot tub?', `Half an ounce for every 100 gallons, once after each refill, if your bottle&rsquo;s label gives the usual rate. A 300 gallon tub takes ${bromideOunces(300)} ounces and a 400 gallon tub takes ${bromideOunces(400)}. Some bottles are weaker, so check yours.`],
      ['Can I use chlorine shock in a bromine hot tub?', 'Yes, in the water. Chlorine turns the bromide reserve into bromine, so your bromine reading goes up. Never let the two products touch while they are dry.'],
      ['Why does my bromine stay at zero with tablets in?', 'Often there is no bromide reserve yet. Tablets dissolve slowly, so they take a long time to build one on their own. Add sodium bromide, then shock, then test again.'],
      ['What should bromine be before I get in?', `At least ${CDC_LOW} ppm and no more than ${CDC_HIGH}, by CDC&rsquo;s range. pH should be between 7.0 and 7.8.`],
    ],
    sources: [['https://www.cdc.gov/healthy-swimming/safety/what-you-can-do-to-stay-healthy-in-hot-tubs.html', 'CDC: staying healthy in hot tubs'], ['https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/testing-sanitizer-levels', 'Marquis Spas: testing sanitizer levels'], ['https://simplifiedpools.com/shop/sirona-spa-care-sodium-bromide/', 'Simplified Pools: Sirona Spa Care Sodium Bromide directions']],
    read: 'Read on 31&nbsp;December&nbsp;2026.',
  },
  {
    app: 'maker-cost',
    dir: 'maker-cost/tumbler-pricing-calculator/',
    title: 'Tumbler pricing calculator: what to charge for a custom cup',
    desc: 'Free tumbler pricing calculator. Add the blank, epoxy, glitter, your hours and the cups that go wrong to see what one custom tumbler costs and what to charge.',
    h1: 'Tumbler pricing calculator',
    js: '/assets/maker-cost/tumbler.js',
    lede: `<strong>Price = (blank + epoxy + decoration + packaging + your time) &divide; the cups you can sell, plus a markup.</strong> Our made-up batch starts six cups and sells five. Each one costs <strong>${usd(t.cost)}</strong>, so at a ${TUMBLER.markup}% markup the price is <strong>${usd(t.price)}</strong>.`,
    form: `<form class="calc" id="tumbler-calc" autocomplete="off">
      <div class="calc-fields">
        ${[['blank', 'Blank tumbler, each ($)'], ['epoxyPrice', 'Price of the epoxy kit ($)'], ['epoxyPack', 'Ounces in the kit'], ['epoxy', 'Epoxy on one cup, all coats (oz)'], ['decor', 'Glitter, vinyl, paint, each ($)'], ['pack', 'Box, lid, straw, each ($)'], ['started', 'Cups you start'], ['sold', 'Cups good enough to sell'], ['hours', 'Hours of work for the batch'], ['rate', 'Your hourly pay ($)'], ['markup', 'Markup on cost (%)'], ['market', 'Price you have in mind ($)']].map(([n, l]) => field(`t-${n}`, l, TUMBLER[n])).join('\n        ')}
      </div>
      <div class="calc-out" id="tumbler-out" aria-live="polite"></div>
      <noscript><p>The calculator needs JavaScript. The sum above works by hand too.</p></noscript>
    </form>
    <p class="small">The starting numbers are made up, so type over them with yours. Nothing you type leaves this page.</p>`,
    body: `<h2>What changes the price most</h2>
    <p>The same made-up cup, with one thing changed each time:</p>
    ${table(['Batch', 'Cost each', 'Price'], [
      ['6 started, 5 sold, 3 hours, as above', usd(t.cost), usd(t.price)],
      ['All 6 turn out well', usd(tPerfect.cost), usd(tPerfect.price)],
      ['12 started, 10 sold, 5 hours', usd(tTen.cost), usd(tTen.price)],
      ['One custom cup, 1.5 hours', usd(tOne.cost), usd(tOne.price)],
    ])}
    <p>One ruined cup in six adds <strong>${usd(t.ruined)}</strong> to every cup you sell. And a single custom order costs more than a batch, because setting up and cleaning up don&rsquo;t shrink with it.</p>
    <h2>What to count</h2>
    <ul>
      <li><strong>Epoxy.</strong> Add up every coat, plus what stays in the mixing cup.</li>
      <li><strong>Your hours.</strong> Count prep, taping, sanding, each coat and cleanup. Leave out the time the cup spins and cures on its own.</li>
      <li><strong>Gloves, sandpaper, tape and brushes.</strong> Small, but in every batch. Put them in with the glitter.</li>
      <li><strong>Postage.</strong> A boxed tumbler is heavy. Charge it on top, or add it to the box.</li>
    </ul>
    <p>Selling online? At ${usd(t.market)}, Etsy&rsquo;s listing, transaction and payment fees take ${usd(t.etsy)}. See ${a('/maker-cost/etsy-fees-2027/', 'what Etsy takes from a sale')}. Selling in person? Check ${a('/booth-log/guides/craft-fair-break-even/', 'how many you must sell to cover a booth')}.</p>
    <h2>Price every cup you make</h2>
    <p>${a('/maker-cost/', 'Craft Cost Pricing Calculator')}, our free Android app, keeps your blanks, epoxy and glitter with their pack prices. Build each design from them once, and when a price changes, every cup that uses it updates. Unlimited supplies and products are free, with no ads and no account. Etsy fees, stock counts and PDFs are in Pro, $6.99 once.</p>`,
    faq: [
      ['How much should I charge for a custom tumbler?', `Add up the blank, epoxy, decoration, packaging and your time, then add a markup. The made-up cup on this page costs ${usd(t.cost)} and sells for ${usd(t.price)} at a ${TUMBLER.markup}% markup. If other sellers near you charge less, check whether they are paying themselves.`],
      ['How do I price in cups that don&rsquo;t turn out?', 'Divide the cost of the whole batch by the cups you can sell, not the cups you started. That shares the loss across the good ones.'],
      ['Should I charge for curing time?', 'Not by the hour, because you can do something else while it cures. Do charge for the time you spend turning, sanding and recoating.'],
      ['Is three times the materials a good rule for tumblers?', 'It can be too low. Tumblers take a lot of hand work, and the rule leaves your hours out. Work out the full cost first, then see whether three times the materials covers it.'],
    ],
  },
  {
    app: 'maker-cost',
    dir: 'maker-cost/sticker-pricing-calculator/',
    title: 'Sticker pricing calculator: cost per sticker and what you keep',
    desc: 'Free sticker pricing calculator. See what one homemade sticker costs, and what is left from a single sticker or a pack after postage and Etsy fees.',
    h1: 'Sticker pricing calculator',
    js: '/assets/maker-cost/sticker.js',
    lede: `<strong>Making a sticker is cheap. Mailing one isn&rsquo;t.</strong> In our made-up batch each sticker costs <strong>${usd(s.cost)}</strong> to make. Sold alone on Etsy for ${usd(s.one.price)} with free shipping, it leaves <strong>${usd(s.one.keep)}</strong>. A pack of ${s.pack.stickers} at ${usd(s.pack.price)} leaves <strong>${usd(s.pack.keep)}</strong>.`,
    form: `<form class="calc" id="sticker-calc" autocomplete="off">
      <div class="calc-fields">
        ${[['vinylPrice', 'Pack of sticker sheets ($)'], ['vinylPack', 'Sheets in the pack'], ['lamPrice', 'Pack of laminate ($)'], ['lamPack', 'Laminate sheets in the pack'], ['ink', 'Ink for one sheet ($)'], ['sheets', 'Sheets you print'], ['per', 'Stickers on a sheet'], ['bad', 'Stickers you throw out'], ['hours', 'Hours of work for the batch'], ['rate', 'Your hourly pay ($)'], ['mail', 'Envelope and postage, each order ($)'], ['price', 'Price of one sticker ($)'], ['packSize', 'Stickers in a pack'], ['packPrice', 'Price of a pack ($)']].map(([n, l]) => field(`s-${n}`, l, STICKER[n])).join('\n        ')}
      </div>
      <div class="calc-out" id="sticker-out" aria-live="polite"></div>
      <noscript><p>The calculator needs JavaScript. The example below works without it.</p></noscript>
    </form>
    <p class="small">The starting numbers are made up, so type over them with yours. No laminate? Put 0 for its price. If the buyer pays postage, put 0 there too. Etsy also takes about 9.5% of that postage, which isn&rsquo;t counted here. Nothing you type leaves this page.</p>`,
    body: `<h2>One sticker or a pack?</h2>
    ${table(['On Etsy, free shipping', 'One sticker', `Pack of ${s.pack.stickers}`], [
      ['Price', usd(s.one.price), usd(s.pack.price)],
      ['Making them, with your time', usd(s.one.made), usd(s.pack.made)],
      ['Envelope and postage', usd(s.one.mail), usd(s.pack.mail)],
      ['Etsy fees', usd(s.one.fees), usd(s.pack.fees)],
      ['You keep', `<strong>${usd(s.one.keep)}</strong>`, `<strong>${usd(s.pack.keep)}</strong>`],
    ])}
    <p>Postage and Etsy&rsquo;s fixed fees are the same for one sticker or five, so packs, sheets and a minimum order do more for you than a higher price on singles. Etsy charges $0.20 a listing, 6.5% of the sale, and 3% plus $0.25 to process the payment; ${a('/maker-cost/etsy-fees-2027/', 'every Etsy fee, explained')}.</p>
    <h2>What to count</h2>
    <ul>
      <li><strong>Every sheet you print,</strong> including test prints and bad cuts. Type the stickers you throw out.</li>
      <li><strong>Ink.</strong> Divide what a set of cartridges or bottles costs by the sheets you get from it.</li>
      <li><strong>Your time.</strong> Count printing, laminating, cutting, weeding and packing orders. Leave out the minutes the cutter runs while you do something else.</li>
      <li><strong>Blades and mats.</strong> They wear out. Add a few cents a sheet to the ink box.</li>
    </ul>
    <h2>Price every design you sell</h2>
    <p>${a('/maker-cost/', 'Craft Cost Pricing Calculator')}, our free Android app, keeps your vinyl, laminate and ink with their pack prices, so a new design takes a minute to price. Unlimited supplies and products are free, with no ads and no account. Etsy fees, stock counts and PDFs are in Pro, $6.99 once.</p>`,
    faq: [
      ['How much should I charge for a sticker?', `Start from what is left after postage and fees, not from what the sticker costs to make. In this page&rsquo;s example a ${usd(s.one.price)} sticker costs ${usd(s.cost)} to make but leaves only ${usd(s.one.keep)} when you mail it from Etsy.`],
      ['How do I work out the cost of one sticker?', 'Add the sticker sheets, laminate, ink and your time for the batch. Divide by the stickers you can sell, not the ones you printed.'],
      ['Are sticker packs worth it?', `Usually. One order pays for one envelope and one set of fixed fees. In the example, a pack of ${s.pack.stickers} leaves ${usd(s.pack.keep)}, against ${usd(s.one.keep)} for a single.`],
      ['What about selling stickers at a craft fair?', `There is no postage, so singles work better. In the example you would keep ${usd(s.one.booth)} on each one for cash, before the booth fee.`],
    ],
  },
];

// -------------------------------------------------------------------- layout

export function render(p) {
  const app = APPS[p.app];
  const url = `https://lonexa.ai/${p.dir}`;
  const attr = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: p.h1, url, description: p.desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Lonexa LLC', url: 'https://lonexa.ai/' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, ans]) => ({ '@type': 'Question', name: text(q), acceptedAnswer: { '@type': 'Answer', text: text(ans) } })) },
  ];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Made by scripts/tool-pages.mjs. Edit it there. -->
<title>${attr(p.title)} | Lonexa</title>
<meta name="description" content="${attr(p.desc)}">
<link rel="canonical" href="${url}">

<meta property="og:type" content="article">
<meta property="og:title" content="${attr(p.title)}">
<meta property="og:description" content="${attr(p.desc)}">
<meta property="og:url" content="${url}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">

${ld.map((o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`).join('\n')}
<script type="module" src="${p.js}"></script>
</head>
<body class="clear-labels">

<div class="shell">
  <header class="masthead">
    <a class="wordmark" href="/">Lonexa<span class="dot">.</span></a>
    <nav>
      <a href="/${p.app}/">${app.name}</a>
      <a href="#faq">Questions</a>
    </nav>
  </header>
</div>

<div class="shell doc">
  <div class="doc-inner">
    <a class="backlink" href="/${p.app}/">&larr; ${app.name}</a>
${p.disclaimer ? `    <aside class="gov-disclaimer" role="note" aria-label="Disclaimer">
      <p><strong>Disclaimer:</strong> ${p.disclaimer} <a href="#sources">Sources&nbsp;&darr;</a></p>
    </aside>
` : ''}    <h1>${p.h1}</h1>

    <p class="lede">${p.lede}</p>

    ${p.form}

    ${p.body}
    <p>
      ${p.app === 'work-months' ? '<!-- play:button -->' : ''}<a class="cta" href="${storeUrl(app.pkg)}${playListing(p.dir)}${playReferrer(p.dir)}">Get it on Google Play &rarr;</a>${p.app === 'work-months' ? '<!-- /play:button -->' : ''}
    </p>

    <section id="faq">
      <h2>Questions</h2>
${p.faq.map(([q, ans]) => `      <h3>${q}</h3>\n      <p>${ans}</p>`).join('\n')}
    </section>
${p.sources ? `
    <section id="sources">
      <h2>Sources</h2>
      <p>${p.read}</p>
      <ul class="source-list">
${p.sources.map(([href, label]) => `        <li>${label}: ${a(href, href.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''))}</li>`).join('\n')}
      </ul>
    </section>
` : ''}  </div>
</div>

<div class="shell">
  <footer>
    <span>&copy; 2026 Lonexa LLC. ${app.footer}</span>
    <span>
      <a href="/guides/">All guides</a> &nbsp;&middot;&nbsp;
      <a href="/${p.app}/privacy/">Privacy</a> &nbsp;&middot;&nbsp;
      <a href="/${p.app}/terms/">Terms</a>
    </span>
  </footer>
</div>

</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const p of PAGES) {
    mkdirSync(new URL(p.dir, ROOT), { recursive: true });
    const file = new URL(`${p.dir}index.html`, ROOT);
    writeFileSync(file, render(p));
    console.log(`wrote ${p.dir} (${readFileSync(file).length} bytes)`);
  }
}

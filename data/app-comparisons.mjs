/**
 * Comparison pages, one per app. Written to disk by scripts/app-comparisons.mjs.
 * A rival's features and price are what its own store listing or website said on
 * `checked`. "Doesn't mention" means exactly that; it isn't proof a feature is missing.
 */
import { DISCLAIMER as TW_DISCLAIMER } from '../scripts/thriftworth/sources.ts';

const play = (id) => `https://play.google.com/store/apps/details?id=${id}`;
/** The app's own disclaimer, as on /vest-ledger/. */
const VL_DISCLAIMER = "Vest Ledger is not a government app. It is not affiliated with, endorsed by or acting for the Internal Revenue Service (IRS) or any government agency. It is not tax advice: every figure is worked out from what you type, and a tax professional or the IRS has the final word.";
const CHECKED = '24&nbsp;December&nbsp;2026';

/** In-person fees on the plans with no monthly cost: [percent, cents per sale]. */
export const CARD_FEES = { square: [2.6, 15], paypal: [2.29, 9], sumup: [2.6, 10], venmo: [1.9, 10] };
const rate = (k) => `${CARD_FEES[k][0]}% + ${CARD_FEES[k][1]}&cent;`;
export const feeCents = (k, dollars) => dollars * CARD_FEES[k][0] + CARD_FEES[k][1];
const usd = (n) => `$${n.toFixed(2).replace(/\.00$/, '')}`;
/** The fee on `sales` sales of `dollars`; with `less`, how much more than that other service. */
const fee = (k, dollars, sales = 1, less = null) =>
  `$${((sales * (feeCents(k, dollars) - (less ? feeCents(less, dollars) : 0))) / 100).toFixed(2)}`;

/** Monthly list price for `n` machines, on whichever VendSoft plan is cheaper (its Business plan starts at $199). */
export const vendsoftMonthly = (n) => Math.min(19 + Math.max(0, n - 5) * 1.5, 49 + Math.max(0, n - 30) * 1.5);
export const roundkeepMonthly = (n) => (n <= 25 ? 19 : 49);

export const PAGES = [
  {
    slug: 'thriftworth', topic: 'itsdeductible-alternative', pkg: 'ai.lonexa.thriftworth', appHtml: 'Donation Value Guide &amp; Tracker', navLabel: 'Donation tracker', checked: CHECKED,
    title: 'ItsDeductible alternatives: 6 replacements compared (2026)',
    description: 'ItsDeductible closed in October 2025. Six replacements compared: which import your old file, which export to TurboTax, what is free, and which need no account.',
    h1: 'ItsDeductible alternatives, compared',
    lede: 'Intuit closed ItsDeductible in October 2025. If you want to <strong>bring in your old ItsDeductible file or send a file to TurboTax Desktop</strong>, look at DeductIt, Deductible Duck or ItsDeducted. If you&rsquo;d rather keep records <strong>on your phone with no account and no subscription</strong>, look at Donations Tracker, GiveTally or our Donation Value Guide &amp; Tracker.',
    stake: 'It does <em>not</em> import ItsDeductible files or export to TurboTax, and for many former ItsDeductible users that settles it.',
    disclaimer: TW_DISCLAIMER,
    tableTitle: 'Six replacements side by side',
    rows: [
      { name: 'DeductIt', url: 'https://deductit.io/pricing', good: 'Closest all-round match. Items, money, mileage and stock, with suggested values and import from ItsDeductible, all on the free plan', cost: 'Free. Supporter $8 a year or $30 once. Pro $15 a year or $60 once', know: 'Needs a sign-in. Receipt photos and the TurboTax file (TXF) start at Supporter' },
      { name: 'Deductible Duck', url: 'https://deductibleduck.com/', good: 'A large value list (almost 7,000 items, it says), ItsDeductible import, TXF for TurboTax Desktop', cost: 'First $1,000 of donations free, then $29.99 a year', know: 'A web app, not a store app' },
      { name: 'ItsDeducted', url: 'https://itsdeducted.com/pricing', good: 'Least typing: photos of a pile, pasted lists, spreadsheets. Excel and TXF export on the free plan', cost: 'Free up to $750 of tracked value, then $29.99 a year', know: 'PDF reports and receipt attachments are Pro' },
      { name: 'Donations Tracker', url: play('net.namreh.donationsTracker'), good: 'Cash, goods and mileage kept on the phone, with receipts and a ZIP or CSV export', cost: 'Free to start; $4.99 once for unlimited tracking and exports', know: 'You set up your own values for goods' },
      { name: 'GiveTally', url: play('com.axionaiapps.deductly'), good: 'Cash and goods with suggested values, no account, works offline', cost: 'Free for 25 item entries, then $14.99 a year or $39.99 once', know: 'PDF and CSV are Pro' },
      { name: 'Donation Value Guide &amp; Tracker (ours)', good: 'Donated goods: Salvation Army guide values, receipt photos, and warnings at the $250, $500 and $5,000 lines', cost: 'Free with no entry limit, spreadsheet export included; $7.99 once for tax-time PDFs', know: 'Android only. No import, no TXF, no web version' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>You have years of ItsDeductible history:</strong> DeductIt or Deductible Duck. Both say they import the files ItsDeductible exported.</li>
      <li><strong>You file with TurboTax Desktop and don&rsquo;t want to retype:</strong> any of the three with TXF export. ItsDeducted includes it free up to its $750 limit.</li>
      <li><strong>You file with TurboTax Online:</strong> Deductible Duck says Online can&rsquo;t take a TXF file, so expect to type totals in. DeductIt sells an automated entry tool in Pro.</li>
      <li><strong>You give mostly cash or drive for charity:</strong> DeductIt or Donations Tracker. Ours is built around donated goods.</li>
      <li><strong>You drop off bags at a thrift store a few times a year and want it private:</strong> this is the case ours is for.</li>
    </ul>`],
      ['What ours does', `<p>On the phone the app is called ThriftWorth. Pick each item and its condition, and it suggests a figure from the Salvation Army&rsquo;s Donation Value Guide, which is built in. You can change any figure. It keeps your photos and the receipt, adds up the year, and tells you when a gift needs a written acknowledgment (<a href="https://www.irs.gov/publications/p526">$250 or more</a>) or the year needs <a href="https://www.irs.gov/forms-pubs/about-form-8283">Form 8283</a> (more than $500 of noncash gifts).</p>
    <p>There is no sign-in and nothing is uploaded. The one-time Pro purchase makes a Form 8283 Section A worksheet and a statement for each drop-off as PDFs. You or your preparer still enter the numbers. On Google Play it is listed as &ldquo;Donation Value Guide &amp; Tracker&rdquo;.</p>
    <p>Only need a few values? Our <a href="/thriftworth/value/">donation value list</a> is free on the web, no app needed. Prefer paper? Print our <a href="/thriftworth/donation-record-sheet/">donation record sheet</a>. Gave to Goodwill? <a href="/thriftworth/goodwill-donation-receipt/">Find your regional Goodwill&rsquo;s receipt page</a>.</p>`],
      ['Before you switch', `<ul>
      <li><strong>Find your old export.</strong> Look for a CSV or ZIP file from ItsDeductible in your downloads. Importers need it.</li>
      <li><strong>Check that you itemize.</strong> Donated goods only lower your tax if you itemize on Schedule A. The new 2026 deduction for people who don&rsquo;t itemize is for cash gifts (<a href="https://www.irs.gov/taxtopics/tc506">IRS Topic 506</a>).</li>
      <li><strong>Treat every suggested value as a starting point.</strong> No app&rsquo;s figure is approved by the IRS. What counts is what the item would sell for, used (<a href="https://www.irs.gov/publications/p561">Publication 561</a>).</li>
    </ul>`],
    ],
    faq: [
      ['Is there a free ItsDeductible replacement?', 'Yes, with limits that differ. DeductIt’s free plan has unlimited donations and ItsDeductible import. ItsDeducted is free up to $750 of tracked value and Deductible Duck up to $1,000. Ours logs donated goods free with no entry limit, but has no import.'],
      ['Which ItsDeductible alternative works with TurboTax?', 'DeductIt, Deductible Duck and ItsDeducted all say they export a TXF file for TurboTax Desktop. DeductIt charges for it. Ours does not make a TurboTax file.'],
      ['Can I import my old ItsDeductible data?', 'DeductIt, Deductible Duck and ItsDeducted say they import files exported from ItsDeductible. You need the file you saved before it closed. Ours cannot import it.'],
    ],
    sourceNote: 'Each app&rsquo;s own page or store listing, read 24 December 2026. The October 2025 closing date is from Intuit&rsquo;s community forum. General information, not tax advice.',
    sources: [
      ['https://deductit.io/pricing', 'DeductIt: plans and prices'],
      ['https://deductibleduck.com/', 'Deductible Duck: features and price'],
      ['https://itsdeducted.com/pricing', 'ItsDeducted: plans and prices'],
      [play('net.namreh.donationsTracker'), 'Donations Tracker on Google Play'],
      [play('com.axionaiapps.deductly'), 'GiveTally on Google Play'],
      ['https://ttlc.intuit.com/community/taxes/discussion/turbotax-is-discontinuing-itsdeductible-again-longtime-users-deserve-better/00/3700314', 'TurboTax community: ItsDeductible closing on October 21, 2025'],
      ['https://www.irs.gov/publications/p526', 'IRS Publication 526: charitable contributions'],
      ['https://www.irs.gov/publications/p561', 'IRS Publication 561: valuing donated property'],
      ['https://www.irs.gov/forms-pubs/about-form-8283', 'IRS: About Form 8283'],
      ['https://www.irs.gov/instructions/i8283', 'IRS: Instructions for Form 8283, for the $5,000 line'],
      ['https://www.irs.gov/taxtopics/tc506', 'IRS Topic 506: charitable contributions'],
      ['https://satruck.org/Home/DonationValueGuide', 'The Salvation Army Donation Value Guide (a charity&rsquo;s list, not an IRS source)'],
    ],
    footer: 'Not affiliated with Intuit, The Salvation Army or any app compared here. ItsDeductible and TurboTax are trademarks of Intuit Inc.',
    link: 'ItsDeductible alternatives compared',
  },
  {
    slug: 'tubkeeper', topic: 'best-hot-tub-chemical-app', pkg: 'ai.lonexa.tubkeeper', appHtml: 'Tubkeeper', checked: CHECKED,
    title: 'Best hot tub chemical apps for Android (2026), compared',
    description: 'Six hot tub chemical apps compared: which are fully free, which walk you through a Taylor test kit, which are really pool apps, and what each one costs.',
    h1: 'The best hot tub chemical apps for Android',
    lede: 'For a <strong>completely free</strong> app that walks you through each test, start with <strong>TubTest</strong>. If you own a pool too, <strong>Pool Math</strong> covers both. Our <strong>Tubkeeper</strong> suits someone who wants a clear &ldquo;can we get in?&rdquo; answer and a drain date that follows how much the tub is used.',
    stake: 'It has been out since November 2026 and has no Google Play rating yet.',
    tableTitle: 'Six apps side by side',
    rows: [
      { name: 'TubTest', url: play('com.stevelucky.testtub'), good: 'Learning to test. Step-by-step help for Taylor K-2005 and K-2006 kits and strips, then the dose. Chlorine, bromine and salt water', cost: 'Free, no ads, no paid tier', know: '4.8 stars from 25 ratings' },
      { name: 'Pool Math by TFP', url: play('com.troublefreepool.poolmath'), good: 'People with a pool as well, and fans of the Trouble Free Pool method', cost: 'Free; Premium $7.99', know: 'Built around pools. Reminders and unlimited history are Premium. 3.0 stars from 393 ratings' },
      { name: 'Pool-Calculator', url: play('com.psiflow.poolcalculator'), good: 'Quick sums. Separate target ranges for hot tubs, and a volume calculator', cost: 'Free, no ads', know: 'Lists chlorine but not bromine. Last updated October 2025. 4.4 stars from 220 ratings' },
      { name: 'FROG Water Care', url: play('com.echoinnovateit.frog'), good: 'Tubs that use FROG or FROG @ease cartridges', cost: 'Free, with ads', know: 'Made for FROG&rsquo;s own system and test strips. 3.7 stars from 594 ratings' },
      { name: 'Hot Tub Chemical Calculator', url: play('com.patchmedia.hottubchemicalcalculator'), good: 'Record keepers: trends, tasks, CSV export, records on the phone', cost: 'Free for one tub; Pro is a one-time unlock', know: 'Its listing names calculators for alkalinity and calcium hardness only' },
      { name: 'Tubkeeper (ours)', good: 'A soak or don&rsquo;t-soak answer after each test, the order to fix things in, and a drain date based on use', cost: 'Free, including the first dose of every test; Pro $6.99 once', know: 'Doses after the first, and reminders, are Pro. Chlorine or bromine; US only' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>New to testing, or using a drop kit:</strong> TubTest. It explains the test itself, which Tubkeeper doesn&rsquo;t.</li>
      <li><strong>Pool and hot tub:</strong> Pool Math, or Pool-Calculator if you only want the arithmetic.</li>
      <li><strong>A FROG system:</strong> FROG&rsquo;s own app, because its chlorine level is lower than usual by design.</li>
      <li><strong>A strip, two minutes and a yes or no before guests arrive:</strong> Tubkeeper.</li>
    </ul>`],
      ['Why a pool app can mislead you in a hot tub', `<p>A pool holds tens of thousands of gallons and a hot tub a few hundred, so a rounding error that means nothing in a pool can overshoot in a tub. Whichever app you use, check two things: that it knows it is a <strong>hot tub</strong>, and that the <strong>gallons</strong> are yours, from the maker&rsquo;s manual.</p>
    <p>Then check the first dose against the product&rsquo;s label. If they disagree, follow the label. Our free <a href="/tubkeeper/dose/">dose guides by tub size</a> show the arithmetic.</p>`],
      ['What Tubkeeper does', `<p>Type in the strip or kit readings and it says whether the water is in range to soak, using the levels on the CDC&rsquo;s <a href="https://www.cdc.gov/healthy-swimming/safety/what-you-can-do-to-stay-healthy-in-hot-tubs.html">hot tub page</a>. Then it lists what to fix, alkalinity first, and shows the working for the dose. The drain date moves as people use the tub. Your log stays on the phone, with no account and no ads.</p>
    <p>Tubkeeper is not a government app, has no affiliation with the CDC and can&rsquo;t certify water as safe. No app can: it only knows the readings you give it.</p>`],
    ],
    faq: [
      ['Is there a free hot tub chemical calculator app?', 'Yes. TubTest and Pool-Calculator are free with no ads and no paid tier. Tubkeeper is free for logging, range checks and the first dose of every test; the remaining doses are a one-time $6.99.'],
      ['Can I use a pool app for my hot tub?', 'Yes, if it lets you set the water up as a hot tub and enter a few hundred gallons. Pool-Calculator has separate hot tub ranges. Check that it covers bromine if that is what you use.'],
      ['Can an app test hot tub water?', 'Not these six. You test with strips or a drop kit and enter the readings; the app works out what they mean and how much to add.'],
    ],
    sourceNote: 'Each app&rsquo;s Google Play listing, read 24 December 2026. Ratings are Google Play&rsquo;s for the United States that day.',
    sources: [
      [play('com.stevelucky.testtub'), 'TubTest: Hot Tub Water Test'],
      [play('com.troublefreepool.poolmath'), 'Pool Math by TFP'],
      [play('com.psiflow.poolcalculator'), 'Pool-Calculator'],
      [play('com.echoinnovateit.frog'), 'FROG Water Care'],
      [play('com.patchmedia.hottubchemicalcalculator'), 'Hot Tub Chemical Calculator (PatchMedia)'],
      ['https://www.cdc.gov/healthy-swimming/safety/what-you-can-do-to-stay-healthy-in-hot-tubs.html', 'CDC: staying healthy in hot tubs'],
    ],
    footer: 'Not affiliated with the CDC or any app compared here.',
    link: 'Hot tub chemical apps compared',
  },
  {
    slug: 'rabbitry-calendar', topic: 'best-rabbit-breeding-app', pkg: 'ai.lonexa.rabbitrycalendar', appHtml: 'Rabbit Breeding &amp; Pedigree', checked: CHECKED,
    title: 'Best rabbit breeding and pedigree apps (2026), compared',
    description: 'Seven rabbit breeding apps compared on price, pedigrees, offline use and herd limits: Everbreed, Hare Raisers, Hutchwise, RabbitLog and more.',
    h1: 'The best rabbit breeding and pedigree apps',
    lede: '<strong>Free, with no limit on rabbits:</strong> Hutchwise, if ads don&rsquo;t bother you. <strong>A big herd, or several devices:</strong> Everbreed, by subscription. <strong>Coat color genetics:</strong> Hare Raisers. <strong>No ads, no account and one payment:</strong> RabbitLog or ours.',
    stake: 'It is one of the newest here and has no Google Play rating yet.',
    tableTitle: 'Seven apps side by side',
    rows: [
      { name: 'Everbreed', url: 'https://everbreed.com/pricing', good: 'Large rabbitries. Phone and web, cage cards you can scan, sales and transfers, a ledger', cost: '$4.99 to $19.99 a month by number of breeders; 30-day trial', know: 'Needs an account. The $4.99 plan covers up to 5 active breeders. 3.6 stars from 329 ratings' },
      { name: 'Hare Raisers', url: play('app.harebnb'), good: 'Predicted litter colors, costs per litter, buyer waitlists. Imports from Everbreed or Evans', cost: 'Free, with Pro features by subscription', know: 'Phone and web with synced data. 5.0 stars from 16 ratings' },
      { name: 'Hutchwise', url: play('com.fernhartlabs.rabbitbreedingtracker'), good: 'The most for nothing: schedule, reminders, pedigree PDF, inbreeding check, backup', cost: 'Free with ads; one $2.99 in-app purchase', know: 'New in October 2026, no rating yet' },
      { name: 'RabbitLog', url: play('com.clearstackapps.rabbitlog'), good: 'A map of your cages, printable cage cards, for-sale cards', cost: 'Free for 12 breeders; full version by subscription or one payment', know: 'Pedigree PDF, cage cards and CSV are in the full version' },
      { name: 'Rabbit Farm record management', url: play('fi.hassan.rabbitry'), good: 'Farm-style records: production, costs, health checks', cost: 'Free with ads and in-app purchases', know: '3.2 stars from 194 ratings' },
      { name: 'RabbitCloud', url: play('com.codeworkers.kanincloud'), good: 'Rabbit profiles with photos, and QR code stall cards', cost: 'Free to install, with in-app purchases', know: 'Its listing doesn&rsquo;t say what is free' },
      { name: 'Rabbit Breeding &amp; Pedigree (ours)', good: 'Reminders with no signal in the barn, shared ancestors shown before you pair, paper pedigrees typed in box by box', cost: 'Free for 3 does&rsquo; calendars and unlimited records; Pro $9.99 once', know: 'Android only. Pedigree PDF is Pro. No cage cards, sales ledger or web version' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>A 4-H or backyard trio:</strong> Hutchwise, or ours. Both cover a buck and two or three does free.</li>
      <li><strong>Show breeders who sell with papers:</strong> compare the pedigree each one prints. Try it with a rabbit whose pedigree you already have on paper.</li>
      <li><strong>Meat rabbitries counting costs:</strong> Hare Raisers or Everbreed. Ours has no money records.</li>
      <li><strong>Moving from Everbreed or Evans:</strong> Hare Raisers says it imports both.</li>
    </ul>`],
      ['Three things to check before you enter a whole herd', `<ol>
      <li><strong>Does it work in your barn?</strong> Turn on airplane mode, record a breeding, and see if the reminder still comes.</li>
      <li><strong>Can you get your records out?</strong> Find the export and open the file before you type in 40 rabbits.</li>
      <li><strong>Can you change the days?</strong> Breeders disagree on when to palpate, when the box goes in and when to wean. The app should follow your barn.</li>
    </ol>`],
      ['What ours does', `<p>Record a breeding and it writes out palpation, nest box in, due date, late check, nest box out and weaning, each with a reminder at 7 in the morning. The days it starts from show where they come from, and you can change them. Before you pair two rabbits it shows the ancestors they share, three generations back, with the inbreeding figure for the litter.</p>
    <p>Everything stays on the phone, and exports are free. On your phone the app is called Rabbitry Calendar. If you only need one due date, our <a href="/rabbitry-calendar/rabbit-gestation-calculator/">rabbit gestation calculator</a> prints a chart with no app at all.</p>`],
    ],
    faq: [
      ['What is the best free rabbit breeding app?', 'Of the seven here, Hutchwise gives the most free: no limit on rabbits, reminders and a pedigree PDF, with ads. Ours is free without ads for three does’ calendars and unlimited records, with the pedigree PDF in Pro.'],
      ['Is Everbreed free?', 'No. The app is a free download, but it needs a paid Everbreed account: $4.99 to $19.99 a month depending on how many active breeders you have, after a 30-day trial.'],
      ['Which rabbit pedigree app works offline?', 'Hutchwise, RabbitLog and ours all say they keep records on the phone and work offline with no account.'],
    ],
    sourceNote: 'Each app&rsquo;s own site or Google Play listing, read 24 December 2026. Ratings are Google Play&rsquo;s for the United States that day.',
    sources: [
      ['https://everbreed.com/pricing', 'Everbreed: plans and prices'],
      [play('com.barntrax.hutch'), 'Everbreed on Google Play'],
      [play('app.harebnb'), 'Hare Raisers'],
      [play('com.fernhartlabs.rabbitbreedingtracker'), 'Hutchwise'],
      [play('com.clearstackapps.rabbitlog'), 'RabbitLog'],
      [play('fi.hassan.rabbitry'), 'Rabbit Farm record management'],
      [play('com.codeworkers.kanincloud'), 'RabbitCloud'],
    ],
    footer: 'Not affiliated with any app compared here.',
    link: 'Rabbit breeding apps compared',
  },
  {
    slug: 'cut-chaser', topic: 'meet-mobile-alternative', pkg: 'ai.lonexa.cutchaser', appHtml: 'Cut Chaser', checked: CHECKED,
    title: 'Meet Mobile alternatives for swim parents (2026)',
    description: 'What can replace Meet Mobile, and what can’t. Live results, best times and cuts compared across Swimmetry, Swim Standards, SwimGeeks, USA Swimming and Cut Chaser.',
    h1: 'Meet Mobile alternatives for swim parents',
    lede: 'For <strong>live results during a US meet</strong>, we didn&rsquo;t find a full replacement: meets publish to Meet Mobile from the software that runs them. For everything after the meet, you have choices. <strong>Best times are free</strong> on USA Swimming&rsquo;s Data Hub, and several apps show <strong>which cut a time makes</strong> without a Meet Mobile subscription.',
    stake: 'It does <em>not</em> show live results or download any: you type in the times.',
    tableTitle: 'What each one replaces',
    rows: [
      { name: 'Meet Mobile', url: play('com.active.aps.meetmobile'), good: 'Heat sheets, psych sheets and live results, at meets whose host publishes them', cost: 'Results: $6.49 a month or $19.99 a year', know: 'Heat sheets can cost extra if the host charges. 2.4 stars from 8,556 ratings' },
      { name: 'USA Swimming Data Hub', url: 'https://data.usaswimming.org/datahub', good: 'Official times, rankings and meet results for USA Swimming members', cost: 'Free, on the web', know: 'A very recent meet may not be there yet' },
      { name: 'Swim Standards', url: play('com.swimstandards.app'), good: 'Best times next to motivational, zone and LSC cuts, plus rankings', cost: 'Free, with a Premium subscription', know: 'Unlimited saved swimmers is Premium. No rating shown yet' },
      { name: 'Swimmetry', url: play('com.tenklakessoftware.swimmetry'), good: 'Following several swimmers, progress charts, college fit', cost: 'Free to start, with a PRO subscription', know: 'Time standards need PRO. 2.5 stars from 100 ratings' },
      { name: 'SwimGeeks', url: play('com.hrwlabs.swimgeeks'), good: 'Looking up a swimmer and their earned cuts, with no account', cost: 'Free lookup; Pro monthly, yearly or once', know: 'Launched December 2026. Saving favorites is Pro' },
      { name: 'Cut Chaser (ours)', good: 'The cut a time makes and the gap to the next one, on a pool deck with no signal', cost: 'Free for one swimmer; Pro $7.99 once', know: 'You type times in. Android only' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>You want to watch from work:</strong> Meet Mobile. If you go to a handful of meets, compare one month at $6.49 with a year at $19.99, and turn off auto-renew if you only want the month.</li>
      <li><strong>You want last month&rsquo;s official times:</strong> USA Swimming&rsquo;s Data Hub, free. Here is <a href="/cut-chaser/find-swim-times/">how to look a swimmer up</a>.</li>
      <li><strong>You want results pulled in for you:</strong> Swim Standards, Swimmetry or SwimGeeks.</li>
      <li><strong>You want to know if that swim was a BB before you leave the pool:</strong> Cut Chaser. The time on the scoreboard is enough.</li>
    </ul>`],
      ['Free ways to get results at the meet', `<ul>
      <li><strong>Ask the host where results go.</strong> Some teams post them on their own website during the meet as well.</li>
      <li><strong>Look for the printed sheets.</strong> Many meets tape results to a wall after each event.</li>
      <li><strong>Check your club&rsquo;s app or team site</strong> a day or two later.</li>
    </ul>`],
      ['What Cut Chaser does', `<p>Type the event and the time, and it shows the USA Swimming motivational cut it makes, B to AAAA, and the gap to the next. A 32.23 in the girls&rsquo; 50 yard free at age 10 is a BB, 0.14 short of an A. It uses the swimmer&rsquo;s age on that day and warns you before a birthday changes the cuts.</p>
    <p>One swimmer is free for good, with every national cut. Pro adds more swimmers, your own meet or LSC cuts, a progress chart and a season PDF. No ads and no account. If you only want the tables, they are <a href="/cut-chaser/times/">free on this site</a>.</p>`],
    ],
    faq: [
      ['Is Meet Mobile free?', 'The download is free. Its Google Play listing says meet results need a subscription: $6.49 a month or $19.99 a year. Heat sheets are often free, but a host can charge for them.'],
      ['Is there a free alternative to Meet Mobile?', 'For official times after the meet, USA Swimming’s Data Hub is free. For checking cuts, Cut Chaser is free for one swimmer. For live results at a US meet, we didn’t find a free app that covers every meet.'],
      ['Why can’t I find my meet on Meet Mobile?', 'A meet appears only if the host publishes it from HY-TEK Meet Manager. Meet Mobile’s listing suggests asking the host to do that.'],
    ],
    sourceNote: 'Each app&rsquo;s Google Play listing, read 24 December 2026. Ratings are Google Play&rsquo;s for the United States that day.',
    sources: [
      [play('com.active.aps.meetmobile'), 'Meet Mobile: Swim, including subscription prices'],
      ['https://data.usaswimming.org/datahub', 'USA Swimming Data Hub'],
      [play('com.swimstandards.app'), 'Swim Standards'],
      [play('com.tenklakessoftware.swimmetry'), 'Swimmetry'],
      [play('com.hrwlabs.swimgeeks'), 'SwimGeeks'],
    ],
    footer: 'Not affiliated with USA Swimming, ACTIVE Network or any app compared here.',
    link: 'Meet Mobile alternatives compared',
  },
  {
    slug: 'trainee-hours', topic: 'best-bcba-fieldwork-tracker', pkg: 'ai.lonexa.traineehours', appHtml: 'Trainee Hours', checked: CHECKED,
    title: 'Best BCBA fieldwork trackers (2026 and 2027 rules), compared',
    description: 'Ripley, FieldworkABA, Trainee Hours and a plain spreadsheet compared: what is free, who fills in the verification forms, and which handle the 2027 rules.',
    h1: 'The best BCBA fieldwork trackers, compared',
    lede: 'If your <strong>supervisor will log in and review your hours</strong>, use <strong>Ripley</strong> or <strong>FieldworkABA</strong>. Both track hours free and charge monthly for filled-in verification forms. If you want records <strong>on your own phone with no account or subscription</strong>, that is what our <strong>Trainee Hours</strong> is for.',
    stake: 'It has no supervisor login. The other two do.',
    disclaimer: 'Trainee Hours is not affiliated with, endorsed by or sponsored by the Behavior Analyst Certification Board (BACB). BCBA and BACB are the BACB&rsquo;s marks, used here only to say which requirements the app checks.',
    tableTitle: 'Four ways to track fieldwork',
    rows: [
      { name: 'Ripley Fieldwork Tracker', url: 'https://ripleyfieldworktracker.com/pricing/', good: 'Trainees whose supervisor wants a dashboard. Monthly requirement checks are free', cost: 'Free with 2 active supervisors. Filled-in monthly forms from $11.97 a month or $119.70 a year', know: 'Web, with an account. The final packet is in the $19.97 a month plan' },
      { name: 'FieldworkABA', url: 'https://www.fieldworkaba.com/pricing', good: 'Forms and signatures in one place, with free PDF exports', cost: 'Free with 1 supervisor. Forms and e-signature $7.95 a month or $79.50 a year', know: 'Web, with an account. They will move old records over on Premium' },
      { name: 'Your own spreadsheet', good: 'Full control and no cost', cost: 'Free', know: 'You write every rule yourself, and must update them for 2027' },
      { name: 'Trainee Hours (ours)', good: 'Each month checked against the 2022 and the 2027 rules side by side, with what is still missing in plain words', cost: 'Free for unlimited sessions and one supervisor; Pro $9.99 once', know: 'Android only. No supervisor login. CSV and form-layout sheets are Pro' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>Your university or employer already uses one:</strong> use that. Your supervisor knowing the tool is worth more than any feature here.</li>
      <li><strong>You want forms filled in and signed online:</strong> FieldworkABA costs less per month than Ripley&rsquo;s plan with forms.</li>
      <li><strong>You want supervisors to see your hours for nothing:</strong> Ripley&rsquo;s free plan includes supervisor dashboards.</li>
      <li><strong>You log between sessions on a phone and want to know if this month counts:</strong> Trainee Hours.</li>
    </ul>`],
      ['The 2027 question to ask any tracker', `<p>New BACB fieldwork requirements started on January 1, 2027, and it is <strong>the date you apply</strong> that decides which set you must meet, not the date of the session. If you haven’t applied yet, your earlier months have to meet the 2027 numbers too. All three trackers here say they support the 2027 rules. Ask whether yours shows <em>both</em> results for the same month, or makes you choose.</p>
    <p>What changes is set out on our <a href="/trainee-hours/bacb-2027-fieldwork-rules/">2027 fieldwork rules page</a>, with the BACB document behind each number.</p>`],
      ['What no tracker does for you', `<p>The BACB accepts only its own current verification forms, so whatever you use, the signed form is what counts. Keep a copy outside the tracker every month. That goes double for Trainee Hours: records live on your phone, so export them or save a backup before you change phones.</p>
    <p>Prefer paper? Our <a href="/trainee-hours/fieldwork-log/">printable fieldwork log</a> is free and works in any browser.</p>`],
    ],
    faq: [
      ['What is the best free BCBA fieldwork tracker?', 'Ripley and FieldworkABA both have free plans on the web, and Trainee Hours is free on Android. Pick Ripley or FieldworkABA if your supervisor will log in, and Trainee Hours if you want no account and a check against both rule sets.'],
      ['Which fieldwork trackers support the 2027 BACB requirements?', 'Ripley, FieldworkABA and Trainee Hours all say they do. Trainee Hours shows the 2022 and 2027 result for each month side by side.'],
      ['Can I switch trackers partway through?', 'Yes. Your signed monthly forms are the record that matters, so keep those. FieldworkABA says it can help move records from an older tracker. In Trainee Hours you would enter past sessions yourself.'],
    ],
    sourceNote: 'Each tracker&rsquo;s own pages, read 24 December 2026, and the BACB&rsquo;s documents. If anything here disagrees with bacb.com, bacb.com is right.',
    sources: [
      ['https://ripleyfieldworktracker.com/pricing/', 'Ripley Fieldwork Tracker: plans and prices'],
      ['https://www.fieldworkaba.com/pricing', 'FieldworkABA: plans and prices'],
      ['https://www.bacb.com/bcba-2027-requirements', 'BACB: 2027 BCBA Requirements'],
      ['https://www.bacb.com/BCBA-2027-transition-resource', 'BACB: guidance for the 2027 transition'],
      ['https://www.bacb.com/bcba-handbook', 'BACB: BCBA Handbook'],
    ],
    footer: 'Not affiliated with the Behavior Analyst Certification Board, Ripley or FieldworkABA.',
    link: 'Fieldwork trackers compared',
  },
  {
    slug: 'maker-cost', topic: 'best-craft-pricing-app', pkg: 'ai.lonexa.makercost', appHtml: 'Craft Cost Pricing Calculator', navLabel: 'Pricing app', checked: '2&nbsp;January&nbsp;2027',
    title: 'Best craft pricing app: 9 for Android, plus iPhone and web (2027)',
    description: 'Nine craft pricing apps for Android compared, plus iPhone and web: what is free, product limits, ads, Etsy fees and one-time prices for handmade sellers.',
    h1: 'The best craft pricing apps, compared',
    lede: 'The best craft pricing app depends on what you can put up with. <strong>Every feature free, with ads:</strong> Makerledger. <strong>Unlimited products free with no ads:</strong> ours, with Etsy fees in a one-time $6.99 Pro. <strong>Crochet and sewing sums:</strong> Tecydo. <strong>Quotes for 3D printing and laser work:</strong> Krafko or CraftPricer. <strong>iPhone:</strong> Craft Price Calculator. <strong>A computer:</strong> CraftsTrack or Craftybase.',
    stake: 'It is new and has no Google Play rating yet.',
    tableTitle: 'Nine Android craft pricing apps side by side',
    rows: [
      { name: 'Makerledger', url: play('com.fernhartlabs.craftpricingcalculator'), good: 'The most for free: materials with waste, labor, machine time, overhead, stock, and fee presets for Etsy, Amazon Handmade, Shopify, Square and craft fairs', cost: 'Free with ads; $2.99 once removes them', know: 'Released October 2026. 50+ installs, no Google Play rating shown' },
      { name: 'Craft Pricing Calculator', url: play('co.uk.handmadeaberdeenshire.craftpricingcalculator'), good: 'One quick sum: materials, hours, a markup', cost: 'Free with ads; in-app purchases $1.49 to $1.99', know: 'The most installed here, out since 2013. 3.0 stars from 419 ratings' },
      { name: 'Tecydo', url: play('com.akynoapps.craftcalculator'), good: 'Crochet, knitting and sewing: 14 calculators for yarn, fabric, elastic and more', cost: 'Free with ads; PRO $12.99 once', know: 'Selling price with labor and margin is in PRO' },
      { name: 'Krafko', url: play('com.makerverse.app'), good: '3D printing, laser and small workshops: machine power and wear, quotes, orders', cost: 'Calculator free with ads; Pro by subscription', know: 'Invoicing, analytics and catalog export need a video ad or Pro' },
      { name: 'CraftPricer', url: play('com.appsbylogik.craftpricer'), good: 'Custom jobs: machine time, wear, a mess-up percentage and customer quote PDFs', cost: 'Free with ads; in-app purchases $2.99 to $24.99', know: 'Unlimited saved jobs and PDFs are in Pro' },
      { name: 'CraftCost', url: play('com.codeensis.craftcost'), good: 'A clear cost and margin screen, Etsy and eBay fee presets, PDF price sheets', cost: 'Free for 3 products; Pro by subscription or one payment', know: 'Free also limits you to 5 of your own materials' },
      { name: 'Handmade Pricing Calculator', url: play('dev.mdwalid.craft_pricing'), good: 'Everything on one screen, several hourly rates, wholesale and retail prices, booth fees', cost: 'Free with ads; Pro $4.99 once', know: 'Free saves 3 products and 20 materials' },
      { name: 'Handmade Inventory &amp; Pricing', url: play('com.SakkanoKanri'), good: 'Photos of supplies, stock counts, sales and best sellers', cost: 'Free with ads and in-app purchases', know: 'More of a stock app than a calculator' },
      { name: 'Craft Cost Pricing Calculator (ours)', good: 'Cost per piece from pack prices, your time and machine time, then a price at your markup', cost: 'Free, no ads, no product limit; Pro $6.99 once', know: 'Etsy and Square fees, stock and PDFs are Pro. Android only' },
    ],
    sections: [
      ['On an iPhone or a computer', `<p>Ours is Android only. These aren&rsquo;t:</p>
    <ul>
      <li><strong><a href="https://apps.apple.com/us/app/craft-price-calculator/id6446635931">Craft Price Calculator</a> (iPhone and iPad):</strong> materials, fees and a profit margin. Free with in-app purchases; tracking sales needs a subscription. 4.3 stars from 146 ratings in the US App Store.</li>
      <li><strong><a href="https://craftstrack.app/">CraftsTrack</a> (web):</strong> pricing with stock, batches, sales and invoices. Free for 5 products and 10 materials; Pro is 299.99 Singapore dollars a year. Its <a href="https://craftstrack.app/tools/craft-pricing-calculator">one-product calculator</a> needs no sign-up.</li>
      <li><strong><a href="https://craftybase.com/handmade-craft-business-software">Craftybase</a> (web), now being renamed Stocksmith:</strong> brings in orders from Etsy and Shopify and tracks stock. The cheapest plan is $24 a month, or $20 a month paid yearly, for one sales channel. 14-day free trial.</li>
      <li><strong><a href="https://tools.puida.com/business/commerce/maker-calc/">MakerCalc</a> (web):</strong> free calculators for jewelry, quilting, 3D printing, vinyl, laser work, candles and soap, with Etsy fees.</li>
    </ul>`],
      ['Which one to pick', `<ul>
      <li><strong>You price one thing, once:</strong> you don&rsquo;t need an app. Use a free web page such as our <a href="/maker-cost/crochet-pricing-calculator/">crochet pricing calculator</a>, or print our <a href="/maker-cost/pricing-worksheet/">pricing worksheet</a>.</li>
      <li><strong>You have dozens of products:</strong> check the free limit first. CraftCost and Handmade Pricing Calculator stop at 3 saved products, CraftsTrack at 5. Ours has no cap.</li>
      <li><strong>You sell on Etsy:</strong> Makerledger has Etsy fees free. CraftCost does too, for its 3 products. Ours puts them in Pro.</li>
      <li><strong>You need invoices and orders:</strong> Krafko. Ours doesn&rsquo;t make invoices.</li>
      <li><strong>You want your Etsy orders brought in:</strong> Craftybase. Ours doesn&rsquo;t connect to any shop.</li>
    </ul>`],
      ['What a craft pricing app should count', `<p>Six things go into a handmade price. Leave one out and the price comes out too low.</p>
    <ul>
      <li><strong>Materials</strong>, at the share of the pack you used.</li>
      <li><strong>Waste:</strong> offcuts, spills and failed pieces.</li>
      <li><strong>Your time</strong>, at an hourly rate.</li>
      <li><strong>Machine time:</strong> power, blades and wear.</li>
      <li><strong>Packaging and overhead</strong>, such as labels, insurance or studio rent.</li>
      <li><strong>Selling fees:</strong> the marketplace, the card payment or the booth.</li>
    </ul>
    <p>Makerledger has its own fields for waste and monthly overhead. Ours doesn&rsquo;t: you count waste in the amount of material, and put a share of overhead under other costs.</p>`],
      ['Test any of them with one product', `<p>Take something you have already made and know well. Say a $14.99 pack of 12 vinyl sheets, and a decal that uses one sheet and 10 minutes of your time at $15 an hour. That is $1.25 of vinyl plus $2.50 of time, so <strong>$3.75</strong> before packaging. If an app gives you a very different figure, it is leaving out your time or counting the whole pack.</p>
    <p>Then add the selling fees, which are easy to forget. Double that cost to $7.50 and sell it on Etsy in the US with free shipping: the listing, transaction and payment fees come to about <strong>$1.17</strong>. That leaves about <strong>$2.58</strong>, before postage. Our page on <a href="/maker-cost/etsy-fees-2027/">Etsy fees</a> has more worked examples.</p>`],
      ['What ours does', `<p>Enter what you paid for a pack and it works out the cost per sheet, foot, ounce or blank. Build a product from those, add your minutes and your machine&rsquo;s minutes, and it shows what one piece costs and what to charge. It warns you in red when a price is below cost. Numbers stay on your phone with no account. On the phone the app is called Maker Cost.</p>`],
    ],
    faq: [
      ['What is the best craft pricing app?', 'No single app is best for everyone. On Android, Makerledger gives you every feature free with ads. Ours, Craft Cost Pricing Calculator, is free for unlimited products with no ads, and Etsy fees are in its one-time $6.99 Pro. On an iPhone, try Craft Price Calculator. On a computer, try CraftsTrack, or Craftybase if you want orders brought in from Etsy or Shopify.'],
      ['What is the best free app for pricing crafts?', 'It depends on the limit you hit first. Makerledger has every feature free, with ads. Ours has no product cap and no ads, but fees are in Pro. Krafko’s calculator is free with ads. CraftCost and Handmade Pricing Calculator stop at 3 saved products. Tecydo keeps the selling price with labor and margin in its paid version.'],
      ['Which craft pricing app includes Etsy fees?', 'Makerledger includes them free. CraftCost, CraftPricer, Handmade Pricing Calculator and Handmade Inventory &amp; Pricing mention Etsy fees too, and Krafko and Tecydo cover marketplace fees in general. Ours works out Etsy and Square fees in Pro, a one-time $6.99.'],
      ['Is there a craft pricing app for iPhone?', 'Yes. Craft Price Calculator is free with in-app purchases, with 4.3 stars from 146 ratings in the US App Store. CraftsTrack runs in a web browser. Ours is Android only.'],
      ['Do I need a craft pricing app or a spreadsheet?', 'A spreadsheet is fine if you like building one. An app helps when material prices change often, or when you want to check a price at a market stall.'],
    ],
    sourceNote: 'Each app&rsquo;s own store listing or website, read 2 January 2027. Ratings and prices are the ones shown in the United States that day. We didn&rsquo;t test the other apps. The vinyl example is made up; its Etsy fees use the US rates in our app, checked 7 December 2026.',
    sources: [
      [play('com.fernhartlabs.craftpricingcalculator'), 'Makerledger: Craft Pricing'],
      ['https://fernhartlabs.com/apps/makerledger/', 'Makerledger&rsquo;s website'],
      [play('co.uk.handmadeaberdeenshire.craftpricingcalculator'), 'Craft Pricing Calculator'],
      [play('com.akynoapps.craftcalculator'), 'Craft Calculator - Tecydo'],
      [play('com.makerverse.app'), 'Krafko: Craft Price Calculator'],
      [play('com.appsbylogik.craftpricer'), 'CraftPricer'],
      [play('com.codeensis.craftcost'), 'CraftCost: Handmade Pricing'],
      [play('dev.mdwalid.craft_pricing'), 'Handmade Pricing Calculator'],
      [play('com.SakkanoKanri'), 'Handmade Inventory &amp; Pricing'],
      ['https://apps.apple.com/us/app/craft-price-calculator/id6446635931', 'Craft Price Calculator on the App Store'],
      ['https://craftstrack.app/', 'CraftsTrack'],
      ['https://craftstrack.app/tools/craft-pricing-calculator', 'CraftsTrack&rsquo;s free calculator'],
      ['https://craftybase.com/handmade-craft-business-software', 'Craftybase'],
      ['https://stocksmith.io/pricing/', 'Craftybase (Stocksmith) prices'],
      ['https://tools.puida.com/business/commerce/maker-calc/', 'MakerCalc'],
    ],
    footer: 'Not affiliated with Etsy, Square or any app compared here.',
    link: 'Craft pricing apps compared',
  },
  {
    slug: 'booth-log', topic: 'best-pos-for-craft-fairs', pkg: 'ai.lonexa.boothlog', appHtml: 'Craft Vendor Sales Tracker', navLabel: 'Sales tracker', checked: CHECKED,
    title: 'Best POS for craft fairs: Square, PayPal, SumUp, Venmo (2026)',
    description: 'What Square, PayPal POS, SumUp and Venmo take from a $20 craft fair sale, what the card readers cost, and what works when the hall has no signal.',
    h1: 'The best POS for craft fairs, by what it costs you',
    lede: '<strong>Lowest card fee and cheapest first reader:</strong> PayPal POS. <strong>Venues with bad signal:</strong> Square, which can hold card payments until you&rsquo;re back online. <strong>No reader at all:</strong> all four can take a tap on your phone. The fees are close, so pick the one you&rsquo;ll be comfortable using with a line at the table.',
    stake: 'Ours is <em>not</em> a POS and can&rsquo;t take a card. It works beside any of these and tells you what the show earned.',
    tableTitle: 'Four ways to get paid, and two trackers',
    rows: [
      { name: 'Square', url: 'https://squareup.com/us/en/pricing', good: 'The safest pick for a first fair. Item buttons, stock counts, receipts, and card payments while offline', cost: `No monthly fee. ${rate('square')} per tap, dip or swipe. Reader $59`, know: 'The highest fee here, by a few cents a sale' },
      { name: 'PayPal POS', url: 'https://www.paypal.com/us/business/pos-system/pricing', good: 'Lowest fee here for a card in person. Used to be called Zettle', cost: `No monthly fee. ${rate('paypal')} per card or QR payment. First reader $29, then $79 each`, know: 'Typing a card number in costs 3.49% + 9&cent;' },
      { name: 'SumUp', url: 'https://www.sumup.com/en-us/pricing/', good: 'A simple reader and no monthly fee', cost: `${rate('sumup')} in person. Plus reader $54, on sale for $37 when we looked`, know: 'Typing a card number in costs 3.5% + 15&cent;. The Solo reader was sold out' },
      { name: 'Venmo business profile', url: 'https://venmo.com/resources/our-fees/', good: 'A printed QR code for buyers who already have Venmo', cost: `${rate('venmo')} on a payment to your business profile. Tap to Pay is 2.29% + 9&cent;`, know: 'The buyer needs the app, so it&rsquo;s a second way to pay, not the only one' },
      { name: 'VendStats', url: play('com.codewerx.vendstats'), good: 'A sales and stock tracker for markets, with booth fees and material costs', cost: 'Free with ads; in-app purchases', know: 'Tracks sales. Its listing doesn&rsquo;t mention taking cards. 10,000+ installs, no Google Play rating shown' },
      { name: 'Craft Vendor Sales Tracker (ours)', good: 'What each show paid you per hour, after booth fee, travel and materials', cost: 'Free, no ads; Pro $12.99 once', know: 'Doesn&rsquo;t take cards or connect to a card reader. Ranking shows against each other is Pro. Android only' },
    ],
    sections: [
      ['What the fee costs you at a fair', `<p>Each one takes a percentage plus a few cents per sale. The cents matter most when you sell small things.</p>
    <div class="table-wrap">
      <table class="compare">
        <thead><tr><th>Fee on</th><th>One $5 sale</th><th>One $20 sale</th><th>A show: 40 sales of $20</th></tr></thead>
        <tbody>
${[['square', 'Square'], ['sumup', 'SumUp'], ['paypal', 'PayPal POS'], ['venmo', 'Venmo (QR code)']].map(([k, n]) => `          <tr><td>${n}</td><td data-label="$5 sale">${fee(k, 5)}</td><td data-label="$20 sale">${fee(k, 20)}</td><td data-label="40 sales of $20">${fee(k, 20, 40)}</td></tr>`).join('\n')}
        </tbody>
      </table>
    </div>
    <p>On $800 of sales the most and least expensive are ${fee('square', 20, 40, 'venmo')} apart. Your booth fee, the drive and your materials will move your profit far more than the choice of card reader.</p>`],
      ['If the venue has no signal', `<ul>
      <li><strong>Square</strong> can take card payments offline. Reconnect within 24 hours or they are declined, and you carry the loss if a card turns out to be bad. Turn the setting on before the day.</li>
      <li><strong>PayPal and SumUp:</strong> the pages we read don&rsquo;t mention taking cards offline, so ask them before you rely on it. PayPal&rsquo;s app listing says a stable connection may be required.</li>
      <li><strong>Anyone:</strong> bring change, and test your phone at the venue during setup.</li>
    </ul>`],
      ['Do you need a reader?', `<p>Not always. Square, PayPal, SumUp and Venmo all offer Tap to Pay, which uses the phone itself for contactless cards and phone wallets. A reader is still useful for a card that has to be inserted, and it means you don&rsquo;t hand your phone around.</p>`],
      ['What a POS won&rsquo;t tell you', `<p>Any of these will show what you sold. The answer to &ldquo;should I book this fair again?&rdquo; also needs the booth fee, the drive, what the stock cost to make and the hours you stood there. A notebook does the job, and so does our free <a href="/booth-log/guides/">craft fair profit calculator</a>.</p>
    <p>Our app does the same sum as you go: tap each sale, mark it cash or card, then enter the booth fee, travel and hours when you pack up. It means tapping a card sale twice, once in your POS and once in ours. If you&rsquo;d rather not, use your POS and run the calculator afterward. On the phone the app is called Booth Log.</p>`],
    ],
    faq: [
      ['What is the best card reader for craft fairs?', 'PayPal’s first reader is the cheapest here at $29, with the lowest card fee. Square’s costs $59 and can take payments offline, which is worth the difference if your fairs are in fields or basements.'],
      ['Is Square good for craft shows?', 'Yes. It has no monthly fee on the free plan, item buttons and an offline mode. It takes 2.6% plus 15 cents per card, so a $20 sale costs you about 67 cents.'],
      ['Can I take cards at a craft fair without a card reader?', 'Yes. Square, PayPal POS, SumUp and Venmo offer Tap to Pay on a phone, for contactless cards and phone wallets. Check that your own phone is supported before the day.'],
      ['Does Craft Vendor Sales Tracker take card payments?', 'No. Keep your card reader. Ours records that a sale was paid by card so your totals add up, then works out what the show earned.'],
    ],
    sourceNote: 'Fees are for the United States on the plans with no monthly fee, read 24 December 2026. Fees and reader prices change, so check before you order. The install count is Google Play&rsquo;s that day.',
    sources: [
      ['https://squareup.com/us/en/pricing', 'Square pricing'],
      ['https://squareup.com/us/en/hardware/contactless-chip-reader', 'Square reader price and offline payments'],
      ['https://squareup.com/help/us/en/article/5068-what-are-square-s-fees', 'Square fees, including Tap to Pay'],
      ['https://www.paypal.com/us/business/pos-system/pricing', 'PayPal POS pricing'],
      [play('com.izettle.android'), 'PayPal POS app'],
      ['https://www.sumup.com/en-us/pricing/', 'SumUp pricing'],
      ['https://www.sumup.com/en-us/card-readers/', 'SumUp card readers'],
      ['https://venmo.com/resources/our-fees/', 'Venmo fees'],
      [play('com.codewerx.vendstats'), 'VendStats Vendor Sales Tracker'],
    ],
    footer: 'Not affiliated with Square, PayPal, SumUp, Venmo or any app compared here.',
    link: 'POS and card readers for craft fairs compared',
  },
  {
    slug: 'tallyvend', topic: 'vending-machine-management-software', pkg: 'ai.lonexa.tallyvend', appHtml: 'Vending Machine Profit Tracker', navLabel: 'Profit tracker', checked: CHECKED,
    title: 'Vending machine management software for small routes (2026)',
    description: 'VendSoft, Roundkeep and three phone apps compared for routes of 1 to 30 machines: monthly cost, free limits, inventory, card readers and commissions.',
    h1: 'Vending machine management software for small routes',
    lede: '<strong>Warehouse stock, pick lists and live card-reader data:</strong> VendSoft. <strong>Matching card-reader exports to your cash counts:</strong> Roundkeep. <strong>Three machines or fewer:</strong> Vending Route is free and does the most. <strong>More machines, no monthly bill, and you only want to know the profit:</strong> ours.',
    stake: 'It is new, has no Google Play rating yet, and does much less than VendSoft.',
    tableTitle: 'Five options side by side',
    rows: [
      { name: 'VendSoft', url: 'https://www.vendsoft.com/pricing/', good: 'The full system: warehouse and machine stock, pick lists, routes, commissions, Nayax and Cantaloupe data', cost: 'From $19 a month for 5 machines, then $1.50 per machine. 14-day trial', know: 'No free plan on its price list. In business since 2012' },
      { name: 'Roundkeep', url: 'https://roundkeep.io/pricing', good: 'Cash counts, expenses, and matching card-reader exports to machines. Made by a working operator', cost: '$19 a month up to 25 machines, $49 up to 100. 30-day trial', know: 'New, and has no free plan. Runs in the browser, on a phone too' },
      { name: 'Vending Route: Inventory &amp; DEX', url: play('com.adelyons.vendingroute'), good: 'Pick lists, DEX files, spoilage dates, and visits recorded with no signal', cost: 'Free for 3 machines and one route; Pro by subscription', know: 'Commission statements, Nayax and imports are Pro' },
      { name: 'CoilRoute', url: play('com.appfactory.coilroute'), good: 'Counting each coil and working out the refill, offline and with no account', cost: 'Free for 3 machines and 30 products; Premium in the app', know: 'Its listing says it does no accounting' },
      { name: 'Vending Machine Profit Tracker (ours)', good: 'Profit per machine after product, card fees and the site&rsquo;s commission', cost: 'Free for any number of machines, no ads; Pro $9.99 once', know: 'No stock counts, pick lists, card-reader connection or driver accounts. Statement PDFs and backup are Pro. Android only' },
    ],
    sections: [
      ['What a year costs', `<p>List prices, paid monthly, after any trial.</p>
    <div class="table-wrap">
      <table class="compare">
        <thead><tr><th>Machines</th><th>VendSoft</th><th>Roundkeep</th><th>Vending Machine Profit Tracker</th></tr></thead>
        <tbody>
${[5, 10, 30].map((n) => `          <tr><td>${n} machines</td><td data-label="VendSoft">${usd(vendsoftMonthly(n) * 12)}</td><td data-label="Roundkeep">${usd(roundkeepMonthly(n) * 12)}</td><td data-label="Vending Machine Profit Tracker">Free, or $9.99 once</td></tr>`).join('\n')}
        </tbody>
      </table>
    </div>
    <p>VendSoft&rsquo;s figure uses whichever plan is cheaper at that size. Paying Roundkeep yearly saves two months. The monthly systems do more. The question is whether you&rsquo;d use what you pay for.</p>`],
      ['Which one fits your route', `<ul>
      <li><strong>One to three machines:</strong> a free app or a sheet of paper is enough. Our <a href="/tallyvend/collection-sheet/">printable collection sheet</a> needs no app at all.</li>
      <li><strong>You keep running out of the good sellers:</strong> you need stock counts and pick lists. Choose VendSoft or Vending Route. Ours won&rsquo;t fix that.</li>
      <li><strong>Your machines have Nayax or Cantaloupe readers:</strong> VendSoft connects to both, and Roundkeep reads their exports. In ours you type the card total yourself.</li>
      <li><strong>Someone else fills the machines:</strong> choose one with driver accounts, such as VendSoft or Vending Route Pro.</li>
      <li><strong>You fill them yourself and want to know which ones pay:</strong> that is what ours is for.</li>
    </ul>`],
      ['What to check in a trial', `<p>Put one real machine in for one real month. Enter the cash, the card sales, the card fees, what you paid for the product and what the site owner gets. If the software can&rsquo;t show you the profit on that machine, it&rsquo;s tracking stock, not your business. Also export your data before the trial ends, so you know you can leave.</p>`],
      ['What ours does', `<p>On the phone the app is called Tallyvend. At each stop, type the cash you counted, the card sales and what you loaded. It takes off the product cost, the card fees and the site&rsquo;s commission, whether that is a percent of gross, a percent after card fees or a flat rent, and shows profit per machine and per site. Your route stays on your phone with no account, so a lost phone means lost records unless you save a backup, which is part of Pro.</p>`],
    ],
    faq: [
      ['Is there free vending machine management software?', 'Yes, with limits. Vending Route and CoilRoute are free for up to 3 machines. Vending Machine Profit Tracker is free for any number, but it tracks money, not stock. VendSoft and Roundkeep offer trials and then start at $19 a month.'],
      ['What is a cheaper alternative to VendSoft?', 'Roundkeep costs less from 6 to 25 machines, at a flat $19 a month. If you only need profit and commissions, Vending Machine Profit Tracker is free. None of the cheaper ones matches VendSoft’s warehouse stock tracking and list of card-reader connections.'],
      ['Do I need software for one vending machine?', 'No. Write down cash, card sales, product cost and commission after each visit. Software starts to help when you can’t remember which machine earned what.'],
      ['Does Vending Machine Profit Tracker track inventory?', 'No. It records what you load at each stop so it can work out product cost and estimate what sells. It doesn’t keep a stock count of your machines or storage.'],
    ],
    sourceNote: 'Each product&rsquo;s own pricing page or Google Play listing, read 24 December 2026. Prices are in US dollars.',
    sources: [
      ['https://www.vendsoft.com/pricing/', 'VendSoft pricing'],
      ['https://roundkeep.io/pricing', 'Roundkeep pricing'],
      [play('com.adelyons.vendingroute'), 'Vending Route: Inventory &amp; DEX'],
      [play('com.appfactory.coilroute'), 'CoilRoute: Vending Restock'],
    ],
    footer: 'Not affiliated with any company or app compared here.',
    link: 'Vending software for small routes compared',
  },
  {
    slug: 'vest-ledger', topic: 'best-rsu-tracker-app', pkg: 'ai.lonexa.vestledger', appHtml: 'ESPP, RSU Tax Basis Calculator', navLabel: 'Tax basis app', checked: '25&nbsp;December&nbsp;2026',
    title: 'Best RSU tracker apps (2026): RSU and ESPP trackers compared',
    description: 'Five RSU and ESPP trackers compared on price, vesting schedules, ESPP support and cost basis at tax time: two for iPhone, two for Android and one for desktop.',
    h1: 'RSU and ESPP tracker apps, compared',
    lede: '<strong>iPhone, RSUs only:</strong> Vestward does the most for 99 cents. <strong>iPhone with an ESPP too:</strong> RSU Tracker. <strong>Android, to see what is about to vest:</strong> RSU Calculator, free with ads. <strong>Android, to fix the cost basis when you sell:</strong> ours. <strong>Everything beside a retirement plan, on a computer:</strong> GlidePath Money.',
    stake: 'On your phone it is called Vest Ledger. It came out in December 2026, has no Google Play rating yet, and does <em>not</em> forecast a vesting schedule or look up share prices.',
    disclaimer: VL_DISCLAIMER,
    tableTitle: 'Five trackers side by side',
    rows: [
      { name: 'Vestward', url: 'https://apps.apple.com/us/app/rsu-tracker-vestward/id6791787914', good: 'Upcoming vests, the gap between tax withheld and tax owed, sales with cost basis, broker CSV import, a tax-season PDF', cost: '$0.99 once', know: 'iPhone, iPad and Mac, on version 26 or later. Its listing doesn&rsquo;t mention ESPP' },
      { name: 'RSU Tracker: Vesting &amp; Value', url: 'https://apps.apple.com/us/app/rsu-tracker-vesting-value/id6797072605', good: 'RSUs and an ESPP in one place, with prices filled in from the ticker', cost: 'Free for two grants. Pro $4.99 a month, $29.99 a year or $39.99 once', know: 'iPhone and iPad. ESPP sale tax, vest reminders and export are Pro. Its listing doesn&rsquo;t mention Form 8949' },
      { name: 'RSU Calculator - Tax &amp; Vesting', url: play('com.hadam.rsucalc'), good: 'A vesting timeline with estimated tax for each vest, all 50 states, unlimited grants', cost: 'Free with ads', know: 'Android. RSUs only. Its listing says it uses 2024 tax rates' },
      { name: 'GlidePath Money', url: 'https://glidepathmoney.com/equity/', good: 'RSUs, stock options and ESPP beside a full retirement plan, kept on your computer', cost: '$129 once, with a year of updates', know: 'Windows, Mac and Linux. Its site says its tax figures don&rsquo;t yet model every part of ESPP and options' },
      { name: 'ESPP, RSU Tax Basis Calculator (ours)', good: 'The corrected basis and Form 8949 line for each ESPP or RSU sale, and the day each ESPP lot qualifies', cost: 'Free for one plan with no limit on lots; Pro $9.99 once', know: 'Android, US only. You type in every purchase, vest and price. No stock options. Tax PDF, CSV and backup are Pro' },
    ],
    sections: [
      ['Which one to pick', `<ul>
      <li><strong>You want to know what vests next and what it&rsquo;s worth:</strong> Vestward on iPhone, RSU Calculator on Android. Ours records shares you already have.</li>
      <li><strong>You sold shares and the 1099-B looks wrong:</strong> ours, if you use Android. For a single sale you don&rsquo;t need an app: our free <a href="/vest-ledger/espp-rsu-cost-basis-calculator/">cost basis calculator</a> runs in the browser.</li>
      <li><strong>You hold ESPP shares and want to wait for the lower tax:</strong> ours counts down to the day each lot qualifies. RSU Tracker compares selling now with holding.</li>
      <li><strong>You have stock options:</strong> not ours. GlidePath lists them.</li>
      <li><strong>You have one grant and never sell:</strong> your broker&rsquo;s own site is probably enough.</li>
    </ul>`],
      ['Why cost basis is the thing to check', `<p>When RSUs vest, their value is taxed as pay and becomes your basis (<a href="https://www.irs.gov/publications/p551">Publication 551</a>). With an ESPP, part of the discount is taxed as pay when you sell (<a href="https://www.irs.gov/publications/p525">Publication 525</a>). The basis on your 1099-B often leaves that amount out, and unless you correct it on <a href="https://www.irs.gov/instructions/i8949">Form 8949</a> it is taxed again as a gain. For RSUs, brokers differ, and some forms already include it.</p>
    <p>So before you rely on any tracker, enter one old sale. Check that it asks for the value on the vest or purchase date, and that its basis is what you paid plus what was taxed as pay.</p>
    <p>Already filing? See <a href="/vest-ledger/espp-rsu-cost-basis-turbotax/">where the corrected basis goes in TurboTax, FreeTaxUSA and H&amp;R Block</a>.</p>`],
      ['What ours does', `<p>Type each purchase from Form 3922, or each vest from your broker&rsquo;s confirmation. It keeps the lots, counts down to each ESPP qualifying date, and when you record a sale it shows the corrected basis with columns (a) to (h) of Form 8949. Pro adds more than one plan or employer, a Year view, a tax-season PDF, CSV files and a backup file.</p>
    <p>Nothing connects to a broker and there is no account. That keeps your numbers on your phone, and it also means more typing than an app that imports a file. Without a Pro backup, a lost phone means lost records.</p>`],
    ],
    faq: [
      ['Is there a free RSU tracker app?', 'Yes. RSU Calculator on Android is free with ads. RSU Tracker on iPhone is free for two grants. Ours on Android, ESPP, RSU Tax Basis Calculator, is free for one plan with no limit on lots.'],
      ['Which app tracks both ESPP and RSUs?', 'RSU Tracker on iPhone, GlidePath Money on a computer, and our app on Android. In ours, keeping an ESPP and an RSU plan side by side needs the one-time $9.99 Pro purchase.'],
      ['Can I track RSUs in a spreadsheet?', 'Yes. Keep the vest date, the value per share that day, the shares you kept and each sale. An app mostly saves you the ESPP date rules and the Form 8949 arithmetic.'],
    ],
    sourceNote: 'Each app&rsquo;s own store listing or website, read 25 December 2026. Prices are for the United States. The IRS pages are the 2025 editions of Publication 525 and the Form 8949 instructions and the December 2025 edition of Publication 551. General information, not tax advice.',
    sources: [
      ['https://apps.apple.com/us/app/rsu-tracker-vestward/id6791787914', 'Vestward on the App Store'],
      ['https://apps.apple.com/us/app/rsu-tracker-vesting-value/id6797072605', 'RSU Tracker: Vesting &amp; Value on the App Store'],
      [play('com.hadam.rsucalc'), 'RSU Calculator - Tax &amp; Vesting on Google Play'],
      ['https://glidepathmoney.com/equity/', 'GlidePath Money: equity page'],
      ['https://glidepathmoney.com/pricing/', 'GlidePath Money: pricing'],
      ['https://www.irs.gov/publications/p551', 'https://www.irs.gov/publications/p551 (basis of stock received as pay)'],
      ['https://www.irs.gov/publications/p525', 'https://www.irs.gov/publications/p525 (how ESPP shares are taxed)'],
      ['https://www.irs.gov/instructions/i8949', 'https://www.irs.gov/instructions/i8949 (correcting the basis)'],
    ],
    footer: 'Not affiliated with the IRS or any app compared here.',
    link: 'RSU and ESPP trackers compared',
  },
];

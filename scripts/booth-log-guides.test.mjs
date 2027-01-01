/**
 * The Booth Log guides must say exactly what the app says.
 *
 *   node --test scripts/booth-log-guides.test.mjs
 *
 * 1. scripts/booth-log/{money,time,ledger,types}.ts are byte-for-byte the app's
 *    (lonexa-booth-log, origin/main), when that repository is next to this one.
 * 2. The calculator's assets/booth-log/guides/domain/*.js are those files with
 *    only the types stripped (and `.ts` imports renamed `.js`).
 * 3. The calculator's worthIt() gives the same answer as calling the app's own
 *    settleShow/breakEven/divideCents directly, across a grid of inputs, and its
 *    maxBoothFee() is the exact boundary according to the app's settleShow.
 * 4. Every figure on every page is re-computed here from the app's own module
 *    and must match what the page prints.
 * 5. The pages on disk are what the generator writes now, each has FAQPage data
 *    matching its visible questions, a Play link tagged
 *    utm_campaign=booth-log-guides-<slug>, a real query behind it, and no
 *    tracking or affiliate code.
 */

import { EMBED_BOX } from './site-footer.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { FORMATS, allPages, browserDomain, get } from './booth-log-guides.mjs';
import * as calc from '../assets/booth-log/guides/show.js';
import * as be from '../assets/booth-log/guides/break-even.js';

const ROOT = new URL('../', import.meta.url);
const APP_DIR = fileURLToPath(new URL('../lonexa-booth-log/', ROOT));
const HAVE_APP = existsSync(`${APP_DIR}src/domain/ledger.ts`);
const DATA = JSON.parse(readFileSync(new URL('data/booth-log-guides.json', ROOT), 'utf8'));

/** The app's own modules when it is checked out next door; otherwise the verified copies. */
const SRC = HAVE_APP ? `${APP_DIR}src/domain/` : fileURLToPath(new URL('scripts/booth-log/', ROOT));
const ledgerApp = await import(`${SRC}ledger.ts`);
const moneyApp = await import(`${SRC}money.ts`);
const timeApp = await import(`${SRC}time.ts`);

const unescape = (s) =>
  s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html) =>
  unescape(
    html
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&rsquo;/g, '’')
      .replace(/&ndash;/g, '–')
      .replace(/&minus;/g, '−')
      .replace(/&times;/g, '×')
      .replace(/&divide;/g, '÷')
      .replace(/&cent;/g, '¢')
      .replace(/&ldquo;/g, '“')
      .replace(/&rdquo;/g, '”'),
  )
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The reference: the same steps the page describes, written directly against
 * the app's module (not through show.js), so a mistake in show.js shows up.
 */
function reference(v) {
  const travelCents = moneyApp.divideCents(v.miles * v.centsPerMile, 1) + (v.otherTravelCents || 0);
  const materials = moneyApp.divideCents(v.salesCents * v.materialsPct, 100);
  const show = { id: 'show', name: v.name || 'This show', startsOn: '2026-01-01', endsOn: '2026-01-01', boothFeeCents: v.boothFeeCents, travelCents, minutes: v.minutes };
  const ledger = ledgerApp.settleShow(show, [
    { id: 'sales', showId: 'show', productId: 'all', productName: 'All sales', qty: 1, unitPriceCents: v.salesCents, unitCostCents: materials, method: 'other' },
  ]);
  const costs = { grossCents: 0, cogsCents: 0, boothFeeCents: v.boothFeeCents, travelCents };
  const perDollar = ledgerApp.breakEven(costs, 100, v.materialsPct);
  const item = v.avgPriceCents > 0 ? ledgerApp.breakEven(costs, v.avgPriceCents, moneyApp.divideCents(v.avgPriceCents * v.materialsPct, 100)) : null;
  return {
    mileageCents: moneyApp.divideCents(v.miles * v.centsPerMile, 1),
    travelCents,
    materialsCents: materials,
    ledger,
    fixedCostsCents: v.boothFeeCents + travelCents,
    marginPerDollarCents: perDollar ? perDollar.marginCents : null,
    breakEvenSalesCents: perDollar ? perDollar.unitsRemaining * 100 : null,
    breakEvenItems: item ? item.unitsRemaining : null,
    itemMarginCents: item ? item.marginCents : null,
    stillToCoverCents: perDollar ? Math.max(0, perDollar.unitsRemaining * 100 - v.salesCents) : null,
  };
}

/** Is `fee` the highest booth fee giving at least `target` an hour, by the app's settleShow? */
function isMaxFee(showArgs, target, fee) {
  const per = (f) => reference({ ...showArgs, boothFeeCents: f }).ledger.netPerHourCents;
  if (fee === null) return per(0) === null || per(0) < target;
  return per(fee) >= target && per(fee + 1) < target;
}

/** The break-even calculator's sums, written against the app's module only. */
function breakEvenReference(v) {
  const costs = { grossCents: 0, cogsCents: 0, boothFeeCents: v.boothFeeCents, travelCents: v.travelCents };
  const fixed = v.boothFeeCents + v.travelCents;
  const side = (feeCents) => {
    const e = ledgerApp.breakEven(costs, v.priceCents, v.costCents + feeCents);
    return {
      feeCents,
      keepsCents: v.priceCents - v.costCents - feeCents,
      items: e ? e.unitsRemaining : null,
      salesCents: e ? e.unitsRemaining * v.priceCents : null,
      leftOverCents: e ? e.unitsRemaining * e.marginCents - fixed : null,
    };
  };
  return { fixedCostsCents: fixed, card: side(moneyApp.divideCents(v.priceCents * v.cardMilliPct, 100000) + v.cardFixedCents), cash: side(0) };
}

const REF = {
  itemsToBreakEven: (a) => breakEvenReference(a),
  worthIt: (a) => reference(a),
  rankByHour: (a) => ledgerApp.rankShows(a.map((s) => reference(s).ledger)).map((l) => l.showName),
  settleShow: (a) => ledgerApp.settleShow(a.show, a.sales),
  reconcileStock: (a) => ledgerApp.reconcileStock(a.stock, a.sales, new Map(a.prices || [])),
};
const FMT_APP = {
  cents: (v) => moneyApp.formatCents(v),
  signed: (v) => moneyApp.formatCents(v, { signed: true }),
  count: (v) => String(v),
  name: (v) => String(v),
  duration: (v) => timeApp.formatDuration(v),
};

const pages = allPages().map((p) => ({ ...p, disk: readFileSync(new URL(`${p.dir}index.html`, ROOT), 'utf8') }));

describe('the copies are the app’s code', () => {
  for (const file of ['money.ts', 'time.ts', 'ledger.ts', 'types.ts']) {
    it(`${file} matches lonexa-booth-log origin/main byte for byte`, { skip: !HAVE_APP && 'app repo not checked out' }, () => {
      const theirs = execFileSync('git', ['-C', APP_DIR, 'show', `origin/main:src/domain/${file}`], { encoding: 'utf8' });
      const ours = readFileSync(new URL(`scripts/booth-log/${file}`, ROOT), 'utf8');
      assert.equal(ours, theirs, `scripts/booth-log/${file} has drifted from the app; copy it over and re-run the generator`);
    });
  }

  it('the calculator’s domain/*.js are the .ts files with only the types stripped', () => {
    for (const [f, js] of Object.entries(browserDomain()))
      assert.equal(readFileSync(new URL(`assets/booth-log/guides/domain/${f}.js`, ROOT), 'utf8'), js, `domain/${f}.js is stale`);
  });

  it('the copies still pass the app’s own worked examples (ledger.test.ts, money.test.ts)', async () => {
    const L = await import('../assets/booth-log/guides/domain/ledger.js');
    const costs = { grossCents: 0, cogsCents: 0, boothFeeCents: 6000, travelCents: 2500 };
    assert.deepEqual(L.breakEven(costs, 1800, 400), { unitsRemaining: 7, marginCents: 1400 });
    assert.equal(L.netPerHour(10000, 390), 1538);
    assert.equal(L.netPerHour(-250, 6000), -3);
    assert.equal(L.breakEven(costs, 400, 400), null);
  });
});

describe('the calculator gives the app’s answer', () => {
  it('worthIt equals the app across a grid of shows', () => {
    let n = 0;
    for (const salesCents of [0, 9999, 31000, 48000, 123456])
      for (const boothFeeCents of [0, 4000, 17550])
        for (const miles of [0, 7, 42, 333])
          for (const centsPerMile of [72.5, 76])
            for (const materialsPct of [0, 15, 30, 63])
              for (const minutes of [0, 45, 480, 1261])
                for (const avgPriceCents of [0, 1799]) {
                  const v = { salesCents, boothFeeCents, miles, centsPerMile, otherTravelCents: miles === 7 ? 1250 : 0, materialsPct, minutes, avgPriceCents };
                  assert.deepEqual(calc.worthIt(v), reference(v), JSON.stringify(v));
                  n++;
                }
    assert.equal(n, 3840);
  });

  it('maxBoothFee is the exact boundary by the app’s settleShow', () => {
    for (const salesCents of [10000, 40000, 60000, 90000, 250000])
      for (const target of [0, 1500, 2000, 3000, 9000])
        for (const minutes of [240, 540]) {
          const s = { salesCents, miles: 60, centsPerMile: 76, otherTravelCents: 0, materialsPct: 30, minutes, avgPriceCents: 0 };
          assert.ok(isMaxFee(s, target, calc.maxBoothFee(s, target)), JSON.stringify({ s, target }));
        }
  });

  it('reads typed amounts with the app’s parsers', () => {
    const raw = { salesCents: '12 dollars', boothFeeCents: '75', miles: '42', centsPerMile: '76', otherTravelCents: '', materialsPct: '30', minutes: '7:30', avgPriceCents: '' };
    assert.ok(calc.readForm(raw).error, 'a malformed amount is refused, not read as zero');
    const ok = calc.readForm({ ...raw, salesCents: '480.5' }).values;
    assert.equal(ok.salesCents, moneyApp.parseCents('480.5'));
    assert.equal(ok.minutes, timeApp.parseHoursToMinutes('7:30'));
    assert.ok(calc.readForm({ ...raw, salesCents: '480', materialsPct: '100' }).error, 'materials must be 0-99%');
  });

  it('the hub’s default inputs give the hub’s worked example', () => {
    const defaults = Object.fromEntries(calc.FIELDS.map(([name, , value]) => [name, value]));
    const v = calc.readForm(defaults).values;
    const hub = pages.find((p) => p.dir === 'booth-log/guides/');
    const per = moneyApp.formatCents(reference(v).ledger.netPerHourCents);
    assert.ok(text(hub.disk).includes(`${per} an hour`), `hub should show ${per} an hour`);
  });
});

describe('the break-even calculator', () => {
  const v = { boothFeeCents: 15000, travelCents: 3040, priceCents: 2500, costCents: 750, cardMilliPct: 2600, cardFixedCents: 15 };
  const raw = Object.fromEntries(be.FIELDS.map(([name, , value]) => [name, value]));

  it('hand-worked: $180.40 to cover, $25 items at $7.50, 2.6% + 15¢', () => {
    // Fee 65¢ + 15¢ = 80¢; keeps $16.70; 180.40 / 16.70 = 10.8, so 11 items; 11 x 16.70 - 180.40 = 3.30.
    assert.deepEqual(be.itemsToBreakEven(v).card, { feeCents: 80, keepsCents: 1670, items: 11, salesCents: 27500, leftOverCents: 330 });
    assert.deepEqual(be.readForm(raw).values, v, 'the form starts with this show');
    const d = be.describe(v);
    assert.equal(d.head + d.tail, '11 items to break even: $275.00 in sales.');
    assert.match(d.notes[0], /\$3\.30 ahead/);
  });

  it('hand-worked: a $5 item, where the card fee adds items', () => {
    // Fee 13¢ + 15¢ = 28¢; keeps $3.22; 180.40 / 3.22 = 56.02, so 57. Cash: 180.40 / 3.50 = 51.5, so 52.
    const r = be.itemsToBreakEven({ ...v, priceCents: 500, costCents: 150 });
    assert.equal(r.card.items, 57);
    assert.equal(r.cash.items, 52);
  });

  it('equals the app’s breakEven across a grid, and is the first whole item that covers the costs', () => {
    let n = 0;
    for (const boothFeeCents of [0, 4000, 17550])
      for (const travelCents of [0, 3040])
        for (const priceCents of [300, 1799, 2500, 12000])
          for (const costCents of [0, 150, 750, 1799])
            for (const cardMilliPct of [0, 2290, 2600, 3500])
              for (const cardFixedCents of [0, 9, 30]) {
                const a = { boothFeeCents, travelCents, priceCents, costCents, cardMilliPct, cardFixedCents };
                const r = be.itemsToBreakEven(a);
                assert.deepEqual(r, breakEvenReference(a), JSON.stringify(a));
                for (const s of [r.card, r.cash]) {
                  if (s.items === null) { assert.ok(s.keepsCents <= 0); continue; }
                  assert.ok(s.items * s.keepsCents >= r.fixedCostsCents);
                  if (s.items > 0) assert.ok((s.items - 1) * s.keepsCents < r.fixedCostsCents);
                }
                n++;
              }
    assert.equal(n, 1152);
  });

  it('says so when there is no break-even point, or nothing to cover', () => {
    assert.equal(be.describe({ ...v, costCents: 2500 }).head, 'No break-even');
    const onlyCash = be.describe({ ...v, costCents: 2450 });
    assert.equal(onlyCash.head, 'No break-even');
    assert.match(onlyCash.notes[0], /cash, it would take 361 items/);
    assert.equal(be.describe({ ...v, boothFeeCents: 0, travelCents: 0 }).head, 'Nothing to cover');
  });

  it('refuses a malformed box and reads empty travel and card fee as zero', () => {
    for (const bad of [{ boothFeeCents: '' }, { boothFeeCents: 'free' }, { priceCents: '0' }, { priceCents: '-5' }, { costCents: '' }, { cardMilliPct: '100' }, { cardMilliPct: 'x' }, { cardMilliPct: '.' }, { cardFixedCents: '0.15' }])
      assert.ok(be.readForm({ ...raw, ...bad }).error, JSON.stringify(bad));
    const ok = be.readForm({ ...raw, travelCents: '', cardMilliPct: '', cardFixedCents: '' }).values;
    assert.deepEqual([ok.travelCents, ok.cardMilliPct, ok.cardFixedCents], [0, 0, 0]);
    assert.equal(be.readForm({ ...raw, cardMilliPct: '2.29%' }).values.cardMilliPct, 2290);
    assert.equal(be.readForm({ ...raw, cardFixedCents: '9¢' }).values.cardFixedCents, 9);
  });

  it('is on the break-even page, and every other guide links to it', () => {
    const dir = 'booth-log/guides/craft-fair-break-even/';
    for (const p of pages) {
      if (p.dir === dir) assert.ok(p.disk.includes('src="/assets/booth-log/guides/break-even.js"') && !p.disk.includes('guides/show.js'));
      else assert.ok(p.disk.includes(`<a href="/${dir}">Craft fair break-even calculator</a>`), p.dir);
    }
  });
});

describe('every figure on every page is the app’s', () => {
  const MARK = /<span class="num" data-calc="([^"]+)" data-args="([^"]+)" data-field="([^"]*)" data-fmt="([^"]+)">([\s\S]*?)<\/span>/g;
  let total = 0;
  for (const p of pages) {
    it(p.dir, () => {
      const marks = [...p.disk.matchAll(MARK)];
      assert.ok(marks.length >= 10, `${p.dir}: only ${marks.length} marked figures`);
      for (const [, name, rawArgs, field, fmt, inner] of marks) {
        const args = JSON.parse(unescape(rawArgs));
        let want;
        if (name === 'maxBoothFee') {
          const fee = calc.maxBoothFee(args.show, args.targetPerHourCents);
          assert.ok(isMaxFee(args.show, args.targetPerHourCents, fee), `${p.dir}: maxBoothFee ${rawArgs}`);
          want = FMT_APP[fmt](fee);
        } else {
          assert.ok(REF[name], `${p.dir}: unknown calculation ${name}`);
          const v = get(REF[name](args), field);
          assert.ok(v !== null && v !== undefined, `${p.dir}: ${name}.${field} is ${v}`);
          want = FMT_APP[fmt](v);
        }
        assert.equal(text(inner), want, `${p.dir}: ${name}(${rawArgs}).${field}`);
        total++;
      }
    });
  }
  it('the page formats are the app’s formatters', () => {
    for (const v of [0, 1, -250, 123456]) for (const f of ['cents', 'signed']) assert.equal(FORMATS[f](v), FMT_APP[f](v));
    assert.equal(FORMATS.duration(1261), FMT_APP.duration(1261));
  });
  it('figures were checked', () => assert.ok(total > pages.length * 10, `${total} figures`));
});

describe('the pages', () => {
  it('on disk are exactly what the generator writes', () => {
    for (const p of pages) assert.equal(p.disk.replace(EMBED_BOX, ''), p.html, `${p.dir} is stale or was edited by hand; re-run scripts/booth-log-guides.mjs`);
  });

  it('there are 8 to 20 of them, and every one has a real query behind it', () => {
    assert.ok(pages.length >= 8 && pages.length <= 20, `${pages.length} pages`);
    for (const p of pages) {
      const slug = p.dir.replace(/^booth-log\/guides\//, '').replace(/\/$/, '');
      assert.ok(DATA.queries.some((q) => q.page === slug), `${p.dir}: no query in data/booth-log-guides.json`);
    }
    for (const q of DATA.queries) assert.match(q.source, /^(Bing|Google)( \+ Google)? autocomplete$/);
  });

  for (const p of pages) {
    it(`${p.dir}: FAQPage data matches the visible questions; Play link tagged; no tracking`, () => {
      const ld = JSON.parse(p.disk.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(ld['@type'], 'FAQPage');
      const faq = p.disk.split('<h2>Questions</h2>')[1].split('<h2>')[0];
      const qs = [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.ok(qs.length >= 3);
      assert.deepEqual(ld.mainEntity.map((e) => [e.name.replace(/'/g, '’'), e.acceptedAnswer.text]), qs);
      const slug = p.dir.replace(/\/$/, '').split('/').join('-');
      assert.ok(slug.startsWith('booth-log-'));
      assert.ok(p.disk.includes(`utm_campaign%3D${slug}"`), `${p.dir}: Play link not tagged ${slug}`);
      assert.ok(/Not affiliated with/.test(p.disk));
      assert.ok(p.disk.includes('US$12.99'), 'Pro price');
      assert.ok(p.disk.includes('<form class="calc"'));
      assert.ok(!/adsbygoogle|googletagmanager|gtag\(|analytics|amzn|amazon\.com|tag=|etsy\.com|squareup/i.test(p.disk), `${p.dir}: tracking or affiliate code`);
    });
  }

  it('the calculator script loads nothing from anywhere else and stores nothing', () => {
    for (const f of ['show.js', 'break-even.js']) {
      const js = readFileSync(new URL(`assets/booth-log/guides/${f}`, ROOT), 'utf8');
      assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|https?:\/\/(?!www\.irs\.gov)/.test(js), f);
    }
  });

  it('/booth-log/ links to every guide', () => {
    const product = readFileSync(new URL('booth-log/index.html', ROOT), 'utf8');
    for (const p of pages) assert.ok(product.includes(`href="/${p.dir}"`), `/booth-log/ does not link ${p.dir}`);
  });
});

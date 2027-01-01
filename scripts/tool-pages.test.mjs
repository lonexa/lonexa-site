/**
 * The pages scripts/tool-pages.mjs makes, their calculators, the receipt checker,
 * the donation lookup, and /embed/ (scripts/embeds.mjs).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { NEEDS, checkReceipt } from '../assets/daycare-dollars/receipt-check.js';
import { FIELDS as STICKER_FIELDS, priceSticker } from '../assets/maker-cost/sticker.js';
import { FIELDS as TUMBLER_FIELDS, priceTumbler } from '../assets/maker-cost/tumbler.js';
import { centsEach, count as howMany, find, rowsFor, toCsv, total } from '../assets/thriftworth/value-lookup.js';
import { GUIDE_ITEMS } from './thriftworth/guide.ts';
import { VALUES } from '../assets/thriftworth/values.js';
import { checkMonth } from '../assets/trainee-hours/rules-checker.js';
import { bromideOunces, bromine } from '../assets/tubkeeper/bromine.js';
import { count } from '../assets/work-months/counter.js';
import { EMBEDS } from '../data/embeds.mjs';
import { nameOf, snippet, withEmbedBox } from './embeds.mjs';
import { TOOL_PAGES } from './play-switch.mjs';
import { withoutFooter } from './site-footer.mjs';
import { BROMINE, PAGES, STICKER, TUMBLER, render } from './tool-pages.mjs';
import { RULES as TH } from './trainee-hours/rules.ts';
import { browserFile, FILES } from './work-months-counter.mjs';
import { RULES as WM } from './work-months/rules.ts';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&times;/g, '×').replace(/&divide;/g, '÷').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const SENDS = /fetch\(|XMLHttp|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|\saction=/;

describe('tool pages', () => {
  it('are what the script makes, and every one is counted as a tool page', () => {
    assert.deepEqual(PAGES.map((p) => p.dir).sort(), [...TOOL_PAGES].sort());
    for (const p of PAGES) assert.equal(withoutFooter(read(`${p.dir}index.html`)), withoutFooter(render(p)), p.dir);
  });

  for (const p of PAGES) {
    it(`${p.dir}: titles, questions, links and privacy`, () => {
      const html = read(`${p.dir}index.html`);
      assert.ok(p.title.length <= 65, `title ${p.title.length}`);
      assert.ok(p.desc.length <= 170, `description ${p.desc.length}`);
      assert.doesNotMatch(html, /undefined|NaN|\[object/);
      assert.doesNotMatch(html + read(p.js.slice(1)), SENDS);
      const faq = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][1][1]);
      const shown = [...html.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [plain(q), plain(a)]);
      assert.deepEqual(faq.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
      assert.match(html, /utm_source%3Dlonexa-site%26utm_medium%3Dweb%26utm_campaign%3D[a-z0-9-]+-calc"/);
      assert.ok(read(`${p.app}/index.html`).includes(`href="/${p.dir}"`), 'linked from the app page');
      assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${p.dir}</loc>`));
      // Every outside link in the words is in the Sources list.
      const sources = html.split('<section id="sources">')[1] ?? '';
      for (const [, u] of html.split('<section id="sources">')[0].matchAll(/<a href="(https:[^"]+)"/g)) assert.ok(sources.includes(`href="${u}"`), u);
    });
  }
});

describe('2027 fieldwork checker', () => {
  const ok = { type: 'supervised', total: '100', supervised: '5', group: '2.5', observed: '60', soFar: '', unrestricted: '' };
  const missed = (change) => checkMonth({ ...ok, ...change }).missed;
  it('passes at each limit and fails just past it', () => {
    for (const type of ['supervised', 'concentrated']) {
      const r = TH['2027'][type];
      const at = { type, supervised: String(r.supervisionPermille / 10), group: '0', observed: String(r.minObservationMinutes) };
      assert.equal(missed(at), 0);
      assert.equal(missed({ ...at, observed: String(r.minObservationMinutes - 1) }), 1);
      assert.equal(missed({ ...at, supervised: String(r.supervisionPermille / 10 - 0.02) }), 1);
      const hours = (h) => missed({ ...at, total: String(h), supervised: String(h * 0.2) });
      assert.deepEqual([19.9, 20, 160, 160.1].map(hours), [1, 0, 0, 1]);
    }
    assert.equal(missed({ group: '2.6' }), 1);
  });
  it('checks unrestricted hours across the total, not the month', () => {
    const p = (u) => checkMonth({ ...ok, soFar: '1000', unrestricted: u }).progress;
    assert.deepEqual([p('600').enough, p('599').enough, p('600').left], [true, false, 60000]);
  });
  it('says what is wrong with odd input', () => {
    for (const [change, words] of [[{ total: '' }, /total hours/], [{ total: 'x' }, /plain numbers/], [{ total: '800' }, /more hours than a month/], [{ supervised: '101' }, /part of the total/], [{ group: '6' }, /part of supervised/], [{ observed: '9999' }, /minutes/], [{ soFar: '1', unrestricted: '2' }, /Unrestricted/]]) assert.match(checkMonth({ ...ok, ...change }).problem, words);
  });
});

describe('trial work month counter', () => {
  const run = (list, today = '2027-01') => count(list.map(([month, pay, hours]) => ({ month, pay, hours })), today);
  it('uses the app’s code', () => {
    for (const f of FILES) assert.equal(read(`assets/work-months/domain/${f}.js`), browserFile(f), f);
    const app = fileURLToPath(new URL('../lonexa-work-months', ROOT));
    if (!existsSync(app)) return;
    for (const f of FILES) assert.equal(read(`scripts/work-months/${f}.ts`), execFileSync('git', ['-C', app, 'show', `origin/main:src/domain/${f}.ts`], { encoding: 'utf8' }), f);
  });
  it('a month counts only when it is over its own year’s amount', () => {
    for (const r of Object.values(WM)) {
      const [at, over] = [r.twpCents / 100, r.twpCents / 100 + 0.01];
      const last = `${r.year}-12`;
      assert.equal(run([[last, String(at)]], last).used, 0, `${r.year} at`);
      assert.equal(run([[last, over.toFixed(2)]], last).used, 1, `${r.year} over`);
    }
    assert.deepEqual([run([['2027-01', '', '80']]).used, run([['2027-01', '', '80.5']]).used], [0, 1]);
  });
  it('rolls over 60 months and stops at nine', () => {
    assert.equal(run([['2022-01', '2000'], ['2022-02', '2000'], ['2027-01', '2000']]).used, 2);
    const nine = Array.from({ length: 10 }, (_, i) => [`2026-${String(i + 1).padStart(2, '0')}`, '1500']);
    const r = run(nine);
    assert.deepEqual([r.used, r.left, r.end, r.months.at(-1).counts], [9, 0, '2026-09', null]);
    assert.equal(run([['2026-12', '1300']]).dropOut.freeFrom, '2031-12');
  });
  it('says what is wrong with odd input', () => {
    assert.match(run([['2027-01', '']]).problem, /Type what you earned/);
    assert.match(run([['2027-01', 'abc']]).problem, /January 2027: type the pay/);
    assert.match(run([['2027-01', '100', 'x']]).problem, /type the hours/);
  });
});

describe('bromine calculator', () => {
  it('matches sums done by hand', () => {
    // 3 ppm x 70.906 / 159.808 x 1514.16 L / 1000 / 0.56 = 3.60 g
    assert.equal(bromine(BROMINE).dose.grams, 3.6);
    assert.equal(bromideOunces(400), 2);
    // Half an ounce of sodium bromide in 100 gallons is about 30 ppm of bromide (77.7% of its weight).
    assert.ok(Math.abs((0.5 * 28.3495 * 1000 * 0.777) / 378.54 - 30) < 1.5);
  });
  it('never doses above CDC’s range, or when the reading is already high', () => {
    assert.match(bromine({ ...BROMINE, aim: '8.5' }).problem, /4 to 8/);
    assert.equal(bromine({ ...BROMINE, now: '9' }).high, true);
    assert.equal(bromine({ ...BROMINE, now: '6' }).dose, null);
    for (const bad of ['', '10', 'x', '-400']) assert.match(bromine({ ...BROMINE, gallons: bad }).problem, /tub’s size/);
  });
});

describe('tumbler and sticker prices', () => {
  it('match sums done by hand', () => {
    // (9.50 + 45/32 x 1.5 + 1.75) x 6 / 5 + 2.25 + 3 x 15 / 5 = 27.28; x 1.5 = 40.92. Etsy on $45: 0.20 + 2.93 + 1.60.
    const t = priceTumbler(TUMBLER);
    assert.deepEqual([t.cost, t.price, t.etsy, t.keep], [2728, 4092, 473, 1299]);
    // (10 x 14.99/20 + 10 x 15.99/20 + 3.50 + 22.50) / 57 = 0.728. Etsy on $3.50: 0.20 + 0.23 + 0.36 (35.5 rounds up).
    const s = priceSticker(STICKER);
    assert.deepEqual([s.good, s.cost, s.one.fees, s.one.keep, s.pack.keep], [57, 73, 79, 73, 823]);
  });
  it('refuse bad boxes and name them', () => {
    for (const [fields, run, base] of [[TUMBLER_FIELDS, priceTumbler, TUMBLER], [STICKER_FIELDS, priceSticker, STICKER]]) {
      for (const [name, label] of fields) for (const bad of ['x', '-1']) assert.ok(run({ ...base, [name]: bad }).error?.startsWith(label), `${name} ${bad}`);
    }
    assert.match(priceTumbler({ ...TUMBLER, sold: '7' }).error, /more than the cups/);
    assert.match(priceSticker({ ...STICKER, bad: '60' }).error, /at least one/);
    assert.equal(priceTumbler({ ...TUMBLER, market: '' }).keep, null);
  });
});

describe('daycare receipt checker', () => {
  it('has a box for everything it checks', () => {
    const html = read('daycare-dollars/fsa-receipt/index.html');
    for (const [name] of NEEDS) assert.ok(html.includes(`type="checkbox" name="${name}"`), name);
  });
  it('splits what the FSA needs from what the tax form needs', () => {
    const all = NEEDS.map((n) => n[0]);
    assert.deepEqual(checkReceipt(all), { fsa: [], tax: [] });
    assert.deepEqual(checkReceipt(all.filter((n) => n !== 'tin')).fsa, []);
    assert.equal(checkReceipt(all.filter((n) => n !== 'tin')).tax.length, 1);
    assert.deepEqual([checkReceipt([]).fsa.length, checkReceipt([]).tax.length], [8, 4]);
  });
});

describe('donation lookup', () => {
  it('finds items by name, other names and guide rows', () => {
    const top = (w) => find(w)[0]?.slug;
    assert.deepEqual(['jeans', 'Couch', 'SOFA', 'winter coat'].map(top), ['jeans', 'sofa', 'sofa', 'winter-coat']);
    assert.deepEqual([find(''), find('zzzz')], [[], []]);
    for (const v of VALUES) assert.ok(find(v.name).includes(v), v.name);
  });
  it('offers every Salvation Army row once, at the guide’s own figures', () => {
    const sa = rowsFor('', VALUES).filter((r) => r.src === 'sa');
    assert.equal(sa.length, GUIDE_ITEMS.length);
    for (const g of GUIDE_ITEMS) {
      const row = sa.find((r) => r.label === `${g.section} › ${g.name}`.replace(/'/g, '’'));
      assert.deepEqual([row?.low, row?.high], [g.lowCents / 100, g.highCents / 100], g.id);
    }
  });
  it('leaves out rows that only share an item with what was typed', () => {
    const jeans = rowsFor('jeans');
    assert.ok(jeans.length >= 8 && !jeans.some((r) => /Snowsuit|Coat|Shoes/.test(r.label)));
    assert.ok(rowsFor('couch').some((r) => r.label === 'Furniture › Sofa'));
    assert.ok(rowsFor('kids shoes').length && rowsFor('kids shoes').every((r) => /^Children’s.*Shoe/.test(r.label)));
    for (const v of VALUES) assert.ok(rowsFor(v.name).length, v.name);
  });
  it('prints every guide’s range for every item, and the whole Salvation Army list', () => {
    const page = read('thriftworth/value/index.html');
    const { items, sources } = JSON.parse(read('data/thriftworth-values.json'));
    const usd = (n) => (Number.isInteger(n) ? `$${n.toLocaleString('en-US')}` : `$${n.toFixed(2)}`);
    for (const item of items) {
      const line = page.split('\n').find((l) => l.includes(`/thriftworth/value/${item.slug}/">`) && l.split('<td').length === 7);
      const cells = line.split('<td').slice(2).map((c) => c.replace(/^[^>]*>|<.*$/g, ''));
      assert.deepEqual(cells, Object.keys(sources).map((k) => {
        const rows = item.rows.filter((r) => r[0] === k);
        if (!rows.length) return '&mdash;';
        const [lo, hi] = [Math.min(...rows.map((r) => r[3])), Math.max(...rows.map((r) => r[4]))];
        return lo === hi ? usd(lo) : `${usd(lo)}&ndash;${usd(hi)}`;
      }), item.slug);
    }
    const full = page.slice(page.indexOf('id="salvation-army"'), page.indexOf('id="which-figure"'));
    for (const g of GUIDE_ITEMS) assert.ok(full.includes(`</td><td>${usd(g.lowCents / 100)}</td><td>${usd(g.highCents / 100)}</td>`), g.id);
    assert.equal(full.match(/<tr><td>/g).length, GUIDE_ITEMS.length);
  });
  it('adds up a list by condition, leaves out bad counts, and writes it as a spreadsheet', () => {
    const shirt = { src: 'sa', label: 'Men’s Clothing › Shirt', low: 3, high: 12 };
    const list = [{ ...shirt, count: '5', condition: 'good' }, { ...shirt, count: '2', condition: 'new' }, { ...shirt, count: '', condition: 'good' }];
    assert.deepEqual(total(list), { cents: 3900, pieces: 7, bad: true });
    assert.equal(centsEach({ ...shirt, condition: 'between' }), 750);
    assert.deepEqual(['0', '1.5', '-2', '12', '1000'].map(howMany), [null, null, null, 12, null]);
    const csv = toCsv(list).trim().split('\r\n');
    assert.equal(csv.length, 4);
    assert.equal(csv[1], '"Men’s Clothing › Shirt","Salvation Army","3.00","12.00","Good","3.00","5","15.00"');
    assert.match(csv[3], /"7","39\.00"$/);
  });
  it('states the 2026 tax rules with their sources and the disclaimer', () => {
    const page = read('thriftworth/value/index.html');
    assert.match(page, /class="gov-disclaimer"/);
    const sources = page.slice(page.indexOf('id="sources"'));
    for (const url of new Set(page.match(/https:\/\/www\.irs\.gov\/[^"<]+/g))) assert.ok(sources.includes(url), url);
    assert.ok(page.includes('0.5% of your adjusted gross income') && page.includes('$16,100'));
  });
});

describe('/embed/', () => {
  const catalog = read('embed/index.html');
  for (const e of EMBEDS) {
    it(`${nameOf(e)}: the page's own form, kept out of search, leading back`, () => {
      const page = read(`${e.page}index.html`);
      const small = read(`embed/${nameOf(e)}/index.html`);
      assert.match(small, /<meta name="robots" content="noindex">/);
      assert.ok(small.includes(`<link rel="canonical" href="https://lonexa.ai/${e.page}">`));
      const form = page.match(new RegExp(`<form[^>]*id="${e.form}"[\\s\\S]*?</form>`))[0].replace(/href="#/g, `href="https://lonexa.ai/${e.page}#`);
      assert.ok(small.includes(form), 'the same form');
      assert.ok(page.includes(`id=${e.pkg}&amp;`), 'the page is about the same app');
      assert.ok(small.includes(`utm_source%3Dlonexa-site%26utm_medium%3Dembed%26utm_campaign%3D${nameOf(e)}-calc"`));
      if (page.includes('class="gov-disclaimer"')) assert.match(small, /class="gov-disclaimer"/);
      assert.doesNotMatch(small, /href="#/);
      const code = snippet(e).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      assert.ok(page.includes(code) && catalog.includes(code));
      assert.match(snippet(e), /<a href="[^"]+" rel="nofollow">Lonexa<\/a>/);
      assert.equal(withEmbedBox(page, e), page, 'building twice changes nothing');
    });
  }
  it('the box does not change a page’s date in the sitemap', () => {
    const e = EMBEDS[0];
    const page = read(`${e.page}index.html`);
    assert.doesNotMatch(withoutFooter(page), /embed-code/);
  });
});

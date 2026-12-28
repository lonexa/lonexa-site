/**
 * /steady-increment/bar-weights/ and /steady-increment/smith-machine-bar-weight/:
 * every weight is sourced, the pages show the data file, and the calculator adds up.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import * as bw from '../assets/steady-increment/bar-weights.js';
import { formatPlateLoad } from '../assets/steady-increment/engine/plates.js';
import { USUAL } from '../assets/steady-increment/plate-calculator.js';
import { DATA, PAGES, fact, fill, middle, questions, range } from './steady-increment-bar-weights.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const [barsPage, smithPage] = PAGES.map(read);

/** Each brand's own site. A new brand needs its own line here; a blog or a forum never gets one. */
const MAKERS = {
  Eleiko: ['eleiko.com', 'media.eleiko.com'], Rogue: ['www.roguefitness.com'], York: ['yorkbarbell.com'],
  'Body-Solid': ['bodysolid.com'], Powerline: ['bodysolid.com'], REP: ['repfitness.com'], Titan: ['titan.fitness'],
  elitefts: ['www.elitefts.com'], Matrix: ['us.matrixfitness.com'], 'Hammer Strength': ['www.lifefitness.com'],
  'Life Fitness': ['www.lifefitness.com'], 'Legend Fitness': ['www.legendfitness.com'], 'Bells of Steel': ['bellsofsteel.us'],
  Atlantis: ['atlantisstrength.com'], Hoist: ['www.hoistfitness.com'], 'Core Health & Fitness': ['www.corehandf.com'],
  Nautilus: ['www.corehandf.com'], TKO: ['www.tkostrength.com'], Watson: ['watsongym.co.uk'], 'TRUE Fitness': ['truefitness.com'],
  'Spirit Fitness': ['www.spiritfitness.com'],
  // The university copy is Precor's own older sheet for the DPL0802.
  Precor: ['www.precor.com', 'www.lsuhsc.edu'],
};

describe('the data', () => {
  for (const r of DATA.rows) {
    it(`${r.id} has a value, unit, source and date`, () => {
      assert.ok(typeof r.value === 'number' && r.value > 0 && r.value < 250);
      if ('valueMax' in r) assert.ok(r.valueMax > r.value);
      assert.ok(['lb', 'kg'].includes(r.unit));
      assert.ok(r.brand && r.model && DATA.groups.some((g) => g.id === r.group));
      const url = new URL(r.source);
      assert.equal(url.protocol, 'https:');
      assert.ok(MAKERS[r.brand]?.includes(url.host), `${url.host} is not ${r.brand}'s own site`);
      assert.match(r.checked, /^20\d\d-\d\d-\d\d$/);
      assert.equal(new Date(`${r.checked}T00:00:00Z`).toISOString().slice(0, 10), r.checked);
      assert.ok(Date.parse(r.checked) <= Date.now() + 864e5, 'checked in the future');
      for (const v of [r.value, r.valueMax].filter(Boolean)) {
        const unit = r.unit === 'lb' ? '(lb|pound)' : 'kg';
        assert.match(r.quote, new RegExp(`(^|[^\\d.])${String(v).replace('.', '\\.')}(\\.0+)? ?${unit}`, 'i'), 'the maker’s wording does not have this value');
      }
    });
  }
  it('has unique ids, no empty group and no duplicate model', () => {
    assert.equal(new Set(DATA.rows.map((r) => r.id)).size, DATA.rows.length);
    assert.equal(new Set(DATA.rows.map((r) => `${r.group} ${r.brand} ${r.model}`)).size, DATA.rows.length);
    for (const g of DATA.groups) assert.ok(DATA.rows.some((r) => r.group === g.id), g.id);
  });
});

const add = (more) => bw.barTotal({ bar: '45', unit: 'lb', ...more });
const aim = (target, more = {}) => bw.targetLoad({ target, bar: '45', plates: USUAL.lb, unit: 'lb', ...more });

describe('adding up plates', () => {
  it('gives hand-worked totals in lb and kg', () => {
    assert.equal(add({ counts: { 45: '1' } }).total, 135);
    assert.equal(add({ counts: { 45: '2', 25: '1', 2.5: '1' } }).total, 280);
    assert.match(bw.totalHtml(add({ counts: { 45: '1' } })), /135 lb<\/strong> <span class="also">61.2 kg/);
    const kg = bw.barTotal({ bar: '20', counts: { 20: '1', 1.25: '1' }, unit: 'kg' });
    assert.equal(kg.total, 62.5);
    assert.match(bw.totalHtml(kg), /62.5 kg<\/strong> <span class="also">137.8 lb/);
    assert.equal(bw.barTotal({ bar: '15', unit: 'kg' }).total, 15);
    assert.match(bw.totalHtml(add({})), /Just the empty bar/);
  });
  it('takes an odd plate, in both units', () => {
    assert.equal(add({ counts: { 45: '1' }, odd: '7.5', oddCount: '2' }).total, 165);
    assert.equal(bw.barTotal({ bar: '20', odd: '0.75', oddCount: '1', unit: 'kg' }).total, 21.5);
    assert.equal(add({ odd: '7,25', oddCount: '1' }).total, 59.5);
    assert.equal(add({ odd: '7.5' }).total, 45, 'a size with no count adds nothing');
  });
  it('says what to fix', () => {
    for (const bar of ['', '0', 'x', '9999']) assert.match(add({ bar }).problem, /empty bar/);
    for (const n of ['1.5', '-1', 'x', '21']) assert.match(add({ counts: { 45: n } }).problem, /whole number/);
    for (const odd of ['x', '0', '7.555', '999']) assert.match(add({ odd, oddCount: '1' }).problem, /other plate/);
    assert.match(add({ oddCount: '1' }).problem, /other plate weighs/);
  });
});

describe('plates for a target', () => {
  it('finds exact loads', () => {
    assert.equal(formatPlateLoad(aim('185').below), '45 / 25');
    assert.equal(formatPlateLoad(aim('115', { bar: '25' }).below), '45');
    const kg = bw.targetLoad({ target: '80', bar: '20', plates: USUAL.kg, unit: 'kg' });
    assert.ok(kg.exact);
    assert.equal(formatPlateLoad(kg.below), '25 / 5');
  });
  it('shows the loads either side of a target it cannot make', () => {
    const r = aim('187');
    assert.equal(r.exact, false);
    assert.deepEqual([r.below.achieved, r.above.achieved], [185, 190]);
    assert.match(bw.targetHtml(r), /can&rsquo;t make exactly 187 lb.*84.8 kg/s);
    const kg = bw.targetLoad({ target: '81', bar: '20', plates: USUAL.kg, unit: 'kg' });
    assert.deepEqual([kg.below.achieved, kg.above.achieved], [80, 82.5]);
    // A 20 kg bar with pound plates.
    const mixed = aim('135', { bar: '44.1' });
    assert.deepEqual([mixed.exact, mixed.below.achieved, mixed.above.achieved], [false, 134.1, 139.1]);
  });
  it('uses an odd plate', () => {
    assert.ok(aim('60', { odd: '7.5', plates: [] }).exact);
    assert.equal(aim('60', { plates: [45] }).exact, false);
    assert.match(aim('60', { odd: 'x' }).problem, /other plate/);
  });
  it('handles less than the bar, no plates and bad input', () => {
    assert.match(bw.targetHtml(aim('30')), /lighter than the empty bar/);
    assert.equal(aim('135', { plates: [] }).above, null);
    for (const t of ['', '0', 'x']) assert.ok(aim(t).problem);
  });
  it('works in reverse of adding up', () => {
    for (let t = 45; t <= 500; t += 5) {
      const counts = Object.fromEntries(aim(String(t)).below.perSide.map((p) => [p.weight, String(p.count)]));
      assert.equal(add({ counts }).total, t);
    }
  });
});

describe('the pages', () => {
  for (const [i, html] of [barsPage, smithPage].entries()) {
    const slug = PAGES[i].split('/')[1];
    it(`${slug}: shows the data file as it is now`, () => assert.equal(html, fill(html), 'run node scripts/steady-increment-bar-weights.mjs'));
    it(`${slug}: one tagged Play button, linked, in the sitemap`, () => {
      const links = html.match(/href="https:\/\/play\.google\.com[^"]*"/g);
      assert.equal(links.length, 1);
      assert.ok(links[0].endsWith(`utm_campaign%3Dsteady-increment-${slug}"`));
      assert.match(html, /Every feature is free/);
      assert.match(html, /workout log for Android/);
      assert.match(html, /none of them has endorsed/);
      assert.doesNotMatch(html, /<img|\bAI\b|[Rr]eddit/);
      assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/steady-increment/${slug}/</loc>`));
      for (const from of ['steady-increment/index.html', 'steady-increment/progressive-overload-app/index.html']) assert.ok(read(from).includes(`href="/steady-increment/${slug}/"`), from);
      assert.equal(questions(html).length, 3);
    });
  }
  it('every row is on one page, linked to its source and dated', () => {
    for (const r of DATA.rows) {
      const page = r.group === 'smith' ? smithPage : barsPage;
      const tr = page.match(new RegExp(`<tr id="${r.id}">.*?</tr>`))?.[0];
      assert.ok(tr, r.id);
      assert.ok(tr.includes(r.source.replace(/&/g, '&amp;')));
      assert.match(tr, /Checked [A-Z][a-z]{2} \d+, 20\d\d/);
    }
  });
  it('the numbers written by hand hold', () => {
    assert.deepEqual(range('olympic-men', 'lb').map(Math.round), [42, 45]);
    assert.deepEqual(range('olympic-women', 'kg').map((n) => Math.round(n * 100) / 100), [15, 15]);
    assert.equal(middle('smith'), 25);
    assert.equal(fact('smith lb'), '6 to 45 lb');
    const smith = (re) => DATA.rows.filter((r) => r.group === 'smith' && r.value === 45).some((r) => re.test(`${r.brand} ${r.model}`));
    assert.ok(smith(/Hoist Dual Action Smith/) && smith(/Life Fitness Axiom Series Smith Rack/));
    assert.equal(add({ bar: '25', counts: { 45: '1' } }).total, 115);
    const heaviestEz = DATA.rows.filter((r) => r.group === 'ez').sort((a, b) => b.value - a.value)[0];
    assert.match(heaviestEz.model, /Rackable/);
  });
  it('the calculator sends and stores nothing', () => assert.doesNotMatch(read('assets/steady-increment/bar-weights.js'), /fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/));
});

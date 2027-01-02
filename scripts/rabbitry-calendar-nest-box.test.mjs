/**
 * /rabbitry-calendar/rabbit-nest-box-size/: sizes stay inside what the sources publish, the panels fit
 * together, and the dates are the gestation calculator's.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { addDays } from '../assets/rabbitry-calendar/domain/dates.js';
import { DEFAULT_RULES, defaultOffsets } from '../assets/rabbitry-calendar/domain/rules.js';
import { planPairing } from '../assets/rabbitry-calendar/domain/schedule.js';
import { gestation } from '../assets/rabbitry-calendar/gestation.js';
import { BREEDS, SIZES, cm, cutList, inches, mm, sideDrawing, sizeForBreed, sizeForWeight } from '../assets/rabbitry-calendar/nest-box.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('rabbitry-calendar/rabbit-nest-box-size/index.html');
const { sources } = JSON.parse(read('data/rabbitry-nest-box-sources.json'));
const DIMS = ['length', 'width', 'height', 'lip'];
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').trim();
const published = (key, dim) => sources.filter((s) => !key || s.classes.includes(key)).flatMap((s) => s[dim] ?? []);

describe('rabbit nest box sizes', () => {
  it('each size is within what the sources publish for that breed size', () => {
    for (const key of ['small', 'medium', 'large']) for (const d of DIMS) {
      const all = published(key, d);
      assert.ok(all.length, `${key} ${d} has a source`);
      assert.ok(SIZES[key][d] >= Math.min(...all) && SIZES[key][d] <= Math.max(...all), `${key} ${d}`);
      assert.ok(published(null, d).includes(SIZES[key][d]), `${key} ${d} is a figure someone published`);
    }
  });
  it('no source is claimed for giants, and the giant row is the largest figure published', () => {
    assert.equal(sources.filter((s) => s.classes.includes('giant')).length, 0);
    for (const d of DIMS) assert.equal(SIZES.giant[d], Math.max(...published(null, d)), d);
  });
  it('the size table matches, in inches and centimeters', () => {
    const cells = [...page.matchAll(/<td>(≥ )?<span data-size="(\w+)\.(\w+)">(\d+)<\/span> in<br><span class="alt">(≥ )?(\d+) cm</g)];
    assert.equal(cells.length, 16);
    for (const [, a, key, d, n, b, c] of cells) {
      assert.equal(Number(n), SIZES[key][d], `${key} ${d}`);
      assert.equal(Number(c), cm(SIZES[key][d]), `${key} ${d} cm`);
      assert.equal(Boolean(a && b), key === 'giant');
    }
  });
  it('the published ranges match the sources', () => {
    const cells = [...page.matchAll(/data-range="(\w+)\.(\w+)">([^<]+)</g)];
    assert.equal(cells.length, 12);
    for (const [, key, d, shown] of cells) {
      const [lo, hi] = [Math.min(...published(key, d)), Math.max(...published(key, d))];
      assert.equal(shown, lo === hi ? String(lo) : `${lo} to ${hi}`, `${key} ${d}`);
    }
  });
  it('links every source, and has no store links', () => {
    for (const s of sources) assert.ok(page.includes(`href="${s.url}"`), s.id);
    assert.doesNotMatch(page, /amazon\.|tractorsupply|etsy\.com|chewy/i);
  });
  it('puts breeds and weights in ARBA’s groups', () => {
    assert.equal(sizeForBreed('New Zealand'), 'large');
    assert.equal(sizeForBreed('Dutch'), 'medium');
    assert.equal(sizeForBreed('Holland Lop'), 'small');
    assert.equal(sizeForBreed('Flemish Giant'), 'giant');
    assert.equal(sizeForBreed('Hamster'), null);
    const all = Object.values(BREEDS).flat();
    assert.equal(new Set(all).size, all.length);
    for (const [w, key] of [[4.3, 'small'], [4.4, 'medium'], [8.8, 'medium'], [8.9, 'large'], [11.9, 'large'], [12, 'giant']]) assert.equal(sizeForWeight(w), key, `${w} lb`);
    for (const [w, key] of [[1.9, 'small'], [2, 'medium'], [4, 'medium'], [5.4, 'large'], [6, 'giant']]) assert.equal(sizeForWeight(w, 'kg'), key, `${w} kg`);
    for (const w of ['', 0, -3, 'x', 90]) assert.equal(sizeForWeight(w), null, String(w));
  });
});

/** The panels as solid blocks, placed the way the steps say. x = length, y = width, z = up. */
function build(list) {
  const p = Object.fromEntries(list.pieces.map((q) => [q.id, q]));
  const t = list.t;
  return {
    floor: [[t, t + p.floor.a], [t, t + p.floor.b], [0, t]],
    sideA: [[0, p.side.a], [0, t], [0, p.side.b]],
    sideB: [[0, p.side.a], [t + p.floor.b, 2 * t + p.floor.b], [0, p.side.b]],
    back: [[0, t], [t, t + p.back.a], [0, p.back.b]],
    front: [[t + p.floor.a, 2 * t + p.floor.a], [t, t + p.front.a], [0, p.front.b]],
    top: [[0, p.top.b], [0, p.top.a], [p.side.b, p.side.b + t]],
  };
}
const overlap = (a, b) => a.map(([lo, hi], i) => Math.min(hi, b[i][1]) - Math.max(lo, b[i][0]));

describe('nest box cut list', () => {
  const boxes = [...Object.values(SIZES), { length: 24, width: 15, height: 17, lip: 8.5 }];
  for (const t of [0.5, 0.75]) for (const box of boxes) {
    it(`${box.length} × ${box.width} × ${box.height} in ${t} inch wood goes together`, () => {
      const list = cutList(box, t);
      const b = build(list);
      const names = Object.keys(b);
      for (const m of names) for (const n of names) if (m < n) assert.ok(overlap(b[m], b[n]).some((o) => o <= 1e-9), `${m} and ${n} are in the same place`);
      // Joined means two faces touch over an area: one gap of zero, the other two directions overlapping.
      for (const [m, n] of [['floor', 'sideA'], ['floor', 'sideB'], ['floor', 'back'], ['floor', 'front'], ['back', 'sideA'], ['back', 'sideB'], ['front', 'sideA'], ['front', 'sideB'], ['top', 'sideA'], ['top', 'sideB'], ['top', 'back']]) {
        const o = overlap(b[m], b[n]).sort((x, y) => x - y);
        assert.ok(Math.abs(o[0]) < 1e-9 && o[1] > 0, `${m} meets ${n}`);
      }
      assert.equal(b.front[0][0] - b.back[0][1], box.length, 'inside length');
      assert.equal(b.sideB[1][0] - b.sideA[1][1], box.width, 'inside width');
      assert.equal(b.back[2][1] - b.floor[2][1], box.height, 'height above the floor');
      assert.equal(b.front[2][1] - b.floor[2][1], box.lip, 'lip above the floor');
      const side = list.pieces[0];
      assert.equal(side.frontEdge, list.pieces[2].b, 'the side meets the top of the front panel');
      assert.equal(side.b, list.pieces[1].b, 'the side is as tall as the back');
      assert.ok(side.a - side.flat > 8, 'room to get in');
      assert.match(sideDrawing(list), /^<svg/);
    });
  }
  it('the table of all four sizes matches', () => {
    const cells = [...page.matchAll(/data-cut="(\w+)\.([\w ]+)">([^<]+)</g)];
    assert.equal(cells.length, 20);
    for (const [, key, name, shown] of cells) {
      const p = cutList(SIZES[key]).pieces.find((q) => q.name === name);
      assert.equal(shown, `${inches(p.a)} × ${inches(p.b)}`, `${key} ${name}`);
    }
  });
  it('writes fractions and millimeters', () => {
    assert.deepEqual([12.5, 12.75, 0.5, 9, 8.0625, 7.99].map(inches), ['12 1/2', '12 3/4', '1/2', '9', '8 1/16', '8']);
    assert.equal(mm(12.5), 318);
  });
  it('refuses a box that can’t be built', () => {
    for (const bad of [{ length: NaN }, { length: 5 }, { width: 40 }, { height: 3 }, { lip: 11 }, { lip: 1 }]) assert.ok(cutList({ ...SIZES.large, ...bad }).error, JSON.stringify(bad));
  });
});

describe('nest box dates', () => {
  it('are the app’s schedule, and the same as the gestation calculator’s', () => {
    for (const bred of ['2027-01-04', '2027-12-20', '2028-02-10', '2027-03-01']) {
      const due = addDays(bred, 31);
      const steps = planPairing(
        { id: 'p', doeId: 'd', buckId: 'b', bredOn: bred, palpatedOn: null, palpation: null, nestBoxInOn: null, outcome: 'kindled' },
        { id: 'l', pairingId: 'p', kindledOn: due, nestBoxOutOn: null, weanedOn: null }, defaultOffsets(),
      );
      const g = gestation(bred);
      for (const s of ['nest_box', 'due', 'box_out', 'late_check']) assert.equal(g[s], steps.find((x) => x.step === s).on, `${bred} ${s}`);
    }
    const g = gestation('2027-01-04');
    assert.deepEqual([g.nest_box, g.due, g.box_out], ['2027-02-01', '2027-02-04', '2027-02-22']);
  });
  it('day numbers on the page are the app’s', () => {
    const marks = [...page.matchAll(/data-day="(\w+)">(\d+)</g)];
    assert.ok(marks.length >= 4);
    for (const [, step, n] of marks) assert.equal(Number(n), DEFAULT_RULES[step].dayOffset, step);
  });
});

describe('nest box page', () => {
  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.ok(shown.length > 0);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
  it('has one app link, with its own campaign', () => {
    const links = page.match(/play\.google\.com[^"]+/g);
    assert.equal(links.length, 1);
    assert.match(links[0], /utm_campaign%3Drabbitry-nest-box$/);
  });
  it('is in the sitemap, and linked from the app page, the gestation calculator and the guides', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/rabbitry-calendar/rabbit-nest-box-size/</loc>'));
    for (const f of ['rabbitry-calendar/index.html', 'rabbitry-calendar/rabbit-gestation-calculator/index.html', 'guides/index.html']) assert.ok(read(f).includes('href="/rabbitry-calendar/rabbit-nest-box-size/"'), f);
  });
});

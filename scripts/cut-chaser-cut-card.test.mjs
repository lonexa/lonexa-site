/**
 * /cut-chaser/swim-cut-card/: every card says what the app says, everything on
 * the picture fits, and what is typed goes nowhere.
 *
 * With lonexa-cut-chaser checked out next door, the answers are compared with
 * its own src/domain; otherwise with the published times in the CSV.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { cleanName, CREDIT, eventLong, exampleTime, fileName, keepEvent, layout, looksLikeFullName, makeCard, NAME_MAX, SIZES, SOURCE } from '../assets/cut-chaser/swim-cut-card.js';
import * as events from '../assets/cut-chaser/domain/events.js';
import { eventsWithStandards } from '../assets/cut-chaser/domain/standards.js';
import { formatTime, parseTime } from '../assets/cut-chaser/domain/time.js';
import { browserFile, dataFile, FILES } from './cut-chaser-cut-card.mjs';
import { allPages, LEVELS, parseCsv } from './cut-chaser-times.mjs';

const ROOT = new URL('../', import.meta.url);
const APP = fileURLToPath(new URL('../lonexa-cut-chaser/', ROOT));
const HAVE_APP = existsSync(`${APP}src/domain/standards.ts`);
const skip = !HAVE_APP && 'app repo not checked out';
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('cut-chaser/swim-cut-card/index.html');
const code = read('assets/cut-chaser/swim-cut-card.js');

const ROWS = [...parseCsv(read('data/cut-chaser/standards-citations.csv')).values()];
const of = (r) => ({ age: r.age_group, gender: r.gender, course: r.course, event: r.event });
const G10 = { age: '10U', gender: 'F', course: 'scy', event: '50 free' }; // 39.79 35.99 32.09 30.89 29.59 28.29

describe('the card uses the app’s own code and table', () => {
  it('browser files are current', () => {
    for (const f of FILES) assert.equal(read(`assets/cut-chaser/domain/${f}.js`), browserFile(f), f);
    assert.equal(read('assets/cut-chaser/domain/standards.data.js'), dataFile());
  });
  it('standards.ts is the app’s, byte for byte', { skip }, () => {
    assert.equal(read('scripts/cut-chaser/standards.ts'), execFileSync('git', ['-C', APP, 'show', 'origin/main:src/domain/standards.ts'], { encoding: 'utf8' }));
  });
  it('the table is the app’s table', { skip }, async () => {
    const mine = (await import('../assets/cut-chaser/domain/standards.data.js')).STANDARDS_DATA;
    assert.deepEqual(mine, (await import(`${APP}src/domain/standards.data.ts`)).STANDARDS_DATA);
  });
  it('a hundredth either side of all 2,892 cuts gives the app’s answer', { skip }, async () => {
    const S = await import(`${APP}src/domain/standards.ts`);
    const C = await import(`${APP}src/domain/cuts.ts`);
    const T = await import(`${APP}src/domain/time.ts`);
    let n = 0;
    for (const r of ROWS) for (const l of LEVELS) for (const off of [-1, 0, 1]) {
      const cs = T.parseTime(r[l]) + off;
      const card = makeCard({ ...of(r), time: T.formatTime(cs) });
      const want = C.standing(cs, S.nationalCuts(r.course, r.age_group, r.gender, r.event));
      assert.deepEqual({ made: card.made, next: card.next, gapCs: card.gapCs, ladder: card.ladder }, want, `${JSON.stringify(of(r))} ${l} ${off}`);
      n++;
    }
    assert.equal(n, 482 * 6 * 3);
  });
});

describe('cut boundaries, against the published times', () => {
  it('equal makes the cut and a hundredth slower does not, in every event', () => {
    for (const r of ROWS) LEVELS.forEach((l, i) => {
      const cs = parseTime(r[l]);
      const key = `${JSON.stringify(of(r))} ${l}`;
      const on = makeCard({ ...of(r), time: r[l] });
      assert.equal(on.made.name, l, key);
      assert.equal(on.next?.name ?? null, LEVELS[i + 1] ?? null, key);
      const off = makeCard({ ...of(r), time: formatTime(cs + 1) });
      assert.equal(off.made?.name ?? null, LEVELS[i - 1] ?? null, key);
      assert.equal(off.next.name, l, key);
      assert.match(off.line, /^0\.01 seconds to /, key);
    });
  });
  for (const [t, headline, line] of [
    ['28.29', 'Made the AAAA cut', 'The fastest of the six cuts'],
    ['28.30', 'Made the AAA cut', '0.01 seconds to AAAA'],
    ['32.09', 'Made the A cut', '1.20 seconds to AA'],
    ['3210', 'Made the BB cut', '0.01 seconds to A'],
    ['39.80', 'Next up: B', '0.01 seconds to go'],
    ['41.29', 'Next up: B', '1.50 seconds to go'],
    ['1:45.00', 'Next up: B', '1:05.21 to go'],
  ]) it(`girls 10 & under 50 free ${t}: ${headline}, ${line}`, () => {
    const c = makeCard({ ...G10, time: t });
    assert.deepEqual([c.headline, c.line], [headline, line]);
  });
  it('missing every cut is put kindly, with the gap', () => {
    const c = makeCard({ ...G10, time: '41.29' });
    assert.equal(c.sentence, '41.29 is a time to build on. The first cut is B, 39.79: 1.50 seconds to go.');
    for (const r of ROWS) {
      const m = makeCard({ ...of(r), time: formatTime(parseTime(r.B) + 250) });
      assert.doesNotMatch(`${m.headline} ${m.line} ${m.sentence}`, /miss|fail|slow|short|no cut|not |only|sorry/i);
    }
  });
});

describe('age groups, courses and events', () => {
  it('the same swim is judged by its own age group', () => {
    const made = ['10U', '11-12', '13-14', '15-16', '17-18'].map((age) => makeCard({ ...G10, age, time: '32.00' }).made?.name ?? null);
    const want = ['10U', '11-12', '13-14', '15-16', '17-18'].map((age) => {
      const r = ROWS.find((x) => x.course === 'scy' && x.age_group === age && x.gender === 'F' && x.event === '50 free');
      return LEVELS.filter((l) => 3200 <= parseTime(r[l])).at(-1) ?? null;
    });
    assert.deepEqual(made, want);
    assert.deepEqual(made.slice(0, 2), ['A', 'B']); // BB is 31.69 at 11-12
    assert.equal(makeCard({ ...G10, gender: 'M', time: '32.00' }).made.name, 'BB'); // the boys' A is 31.09
  });
  it('offers exactly the events in the table', () => {
    for (const c of ['scy', 'lcm', 'scm']) for (const a of ['10U', '11-12', '13-14', '15-16', '17-18']) for (const g of ['F', 'M'])
      assert.deepEqual(eventsWithStandards(c, a, g).sort(), ROWS.filter((r) => r.course === c && r.age_group === a && r.gender === g).map((r) => r.event).sort());
    assert.ok(makeCard({ ...G10, event: '1650 free', time: '20:00.00' }).error);
  });
  it('keeps the event when the pool changes, or its meters twin', () => {
    const at = (c, a = '13-14') => eventsWithStandards(c, a, 'F');
    assert.equal(keepEvent('200 breast', at('lcm')), '200 breast');
    assert.equal(keepEvent('1650 free', at('lcm')), '1500 free');
    assert.equal(keepEvent('400 free', at('scy')), '500 free');
    assert.equal(keepEvent('1650 free', at('scy', '10U')), '50 free');
    assert.equal(keepEvent('', at('scy')), '50 free');
  });
  it('long names are written out', () => {
    assert.equal(eventLong('400 im'), '400 Individual Medley');
    assert.equal(eventLong('200 breast'), '200 Breaststroke');
    assert.equal(eventLong('1650 free'), '1650 Freestyle');
    for (const e of events.COURSES.flatMap(events.eventsFor)) assert.doesNotMatch(eventLong(e), /undefined/);
  });
  it('times it can’t use get a plain request, never a card', () => {
    for (const time of ['', 'fast', '0', '1:75.00', '-3', undefined]) assert.match(makeCard({ ...G10, time }).error, /^Type a time like/, String(time));
    assert.match(makeCard({ ...G10, time: '3.20' }).error, /far faster than the top cut/);
    assert.ok(makeCard({ ...G10, time: '3:20.00' }).check);
    assert.equal(makeCard({ ...G10, time: '55.00' }).check, '');
  });
  it('the example makes an A in every event', () => {
    for (const r of ROWS) assert.equal(makeCard({ ...of(r), time: exampleTime(of(r)) }).made.name, 'A');
  });
});

describe('the picture', () => {
  // Wider than Archivo Bold really sets, so passing here leaves room to spare.
  const measure = (t, size) => [...t].length * size * 0.62;
  const check = (spec) => {
    const { w, h } = SIZES[spec.size];
    const ops = layout(spec, measure);
    const texts = ops.filter((o) => o.kind === 'text');
    for (const o of texts) {
      const width = measure(o.text, o.size);
      const left = o.align === 'left' ? o.x : o.align === 'right' ? o.x - width : o.x - width / 2;
      assert.ok(left >= 60 && left + width <= w - 60, `"${o.text}" runs off the side`);
      assert.ok(o.size >= 18, `"${o.text}" is too small (${o.size})`);
      assert.ok(o.y - o.size > 0 && o.y + o.size * 0.3 < h, `"${o.text}" runs off the top or bottom`);
      if (spec.size === 'tall') assert.ok(o.y - o.size >= 250 && o.y <= 1640, `"${o.text}" is under a phone app’s buttons`);
    }
    return texts.map((o) => o.text);
  };
  it('is square or tall', () => assert.deepEqual(SIZES, { square: { w: 1080, h: 1080 }, tall: { w: 1080, h: 1920 } }));
  it('fits every event, in both sizes, with a long name, and carries the small print', () => {
    for (const size of ['square', 'tall']) for (const r of ROWS) for (const time of [r.B, r.AAAA, formatTime(parseTime(r.B) * 2)]) {
      const card = makeCard({ ...of(r), time });
      for (const name of ['', 'W'.repeat(NAME_MAX)]) {
        const t = check({ card, name, size });
        for (const want of [card.title, card.time, card.headline, card.line, CREDIT, SOURCE, ...(name && [name] || [])]) assert.ok(t.includes(want), want);
        for (const l of LEVELS) assert.ok(t.includes(l) && t.includes(r[l]), l);
        assert.ok(!t.includes('EXAMPLE'));
      }
    }
  });
  it('ends with the credit, small', () => {
    assert.equal(CREDIT, 'Cut Chaser, lonexa.ai/cut-chaser');
    for (const size of ['square', 'tall']) {
      const o = layout({ card: makeCard({ ...G10, time: '32.09' }), size }, measure).filter((x) => x.kind === 'text');
      const c = o.find((x) => x.text === CREDIT);
      assert.ok(c.size <= 30 && o.every((x) => x.y <= c.y));
    }
  });
  it('marks the example', () => assert.ok(check({ card: makeCard({ ...G10, time: '31.94' }), name: 'W'.repeat(20), size: 'square', example: true }).includes('EXAMPLE')));
});

describe('names and privacy', () => {
  it('names are optional, tidied and short', () => {
    assert.equal(cleanName(undefined), '');
    assert.equal(cleanName('  Mia \n '), 'Mia');
    assert.equal(cleanName('Zoë\u202E'), 'Zoë');
    assert.equal([...cleanName('🐟'.repeat(50))].length, NAME_MAX);
  });
  it('spots a full name', () => {
    assert.ok(looksLikeFullName('Sam Example'));
    for (const n of ['Sam', 'Sam E', '']) assert.ok(!looksLikeFullName(n), n);
  });
  it('the file name never holds the swimmer’s name', () => assert.equal(fileName(makeCard({ ...G10, time: '32.09' }), 'tall'), 'swim-cut-card-50-free-scy-tall.png'));
  it('the code sends and stores nothing', () => {
    assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|cookie|pushState|replaceState|https?:\/\//);
    assert.doesNotMatch(page, /<form[^>]*(action|method)=/);
    // With no name attribute, a typed field can't end up in an address even if the script fails to load.
    for (const [tag] of page.matchAll(/<(?:input|select)[^>]*>/g)) assert.ok(/type="radio"/.test(tag) || !/\sname=/.test(tag), tag);
  });
});

describe('the page', () => {
  it('its examples are what the card says', () => {
    const spans = [...page.matchAll(/data-card="([^"]+)">([^<]+)</g)];
    assert.equal(spans.length, 4);
    for (const [, key, shown] of spans) {
      const [age, gender, course, event, time, field] = key.split('|');
      const c = makeCard({ age, gender, course, event, time });
      assert.equal(shown, { made: c.made.name, 'made-time': formatTime(c.made.cs), gap: formatTime(c.gapCs) }[field], key);
    }
  });
  it('has the posting tip, the sources and no logo or endorsement', () => {
    assert.match(page, /leave your child&rsquo;s full name, school and team off a public post/);
    assert.match(page, /The name stays on this device\./);
    assert.ok(page.includes('href="https://www.usaswimming.org/times/popular-resources/time-standards"'));
    assert.ok(page.includes('dated 10/10/2025'));
    assert.ok(page.includes('not affiliated with or endorsed by USA Swimming'));
    assert.doesNotMatch(page.replace(/not affiliated with or endorsed by/g, ''), /logo|official|endorsed|partner/i);
    assert.deepEqual([...page.matchAll(/<img[^>]*>/g)].map((m) => m[0]), ['<img id="card-img" alt="" hidden>']);
  });
  it('has one Play button, tagged with this page', () => {
    const links = [...page.matchAll(/href="(https:\/\/play\.google\.com[^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(links, ['https://play.google.com/store/apps/details?id=ai.lonexa.cutchaser&amp;listing=time-standards&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3Dcut-chaser-swim-cut-card']);
  });
  it('is in the sitemap and linked once from every national times page', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/cut-chaser/swim-cut-card/</loc>'));
    assert.ok(read('cut-chaser/index.html').includes('href="/cut-chaser/swim-cut-card/"'));
    const pages = allPages();
    assert.equal(pages.length, 19);
    for (const { dir } of pages) {
      const links = [...read(`${dir}index.html`).matchAll(/href="\/cut-chaser\/swim-cut-card\/([^"]*)"/g)].map((m) => m[1]);
      const m = dir.match(/(girls|boys)-([\d-]+)(under)?\/$/);
      const want = m ? `?age=${m[3] ? '10U' : m[2]}&amp;gender=${m[1] === 'girls' ? 'F' : 'M'}` : '';
      assert.deepEqual(links, [want], dir);
    }
  });
});

/**
 * /cut-chaser/swim-time-converter/: the sums follow the cited formula, and
 * every example, factor and comparison on the page is what the code returns.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { convert, convertTyped, EVENTS, LONG, nameIn, SOURCE_URL, TURN, working } from '../assets/cut-chaser/converter.js';
import { formatTime, parseTime } from '../assets/cut-chaser/domain/time.js';
import { browserFile } from './cut-chaser-converter.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('cut-chaser/swim-time-converter/index.html');
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').trim();
const cells = (tr) => [...tr.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => text(m[1]));
const conv = (t, event, from, to) => formatTime(convert(parseTime(t), event, from, to));

/** USA Swimming's cuts, as pairs of the same age group, gender, event and level. */
const CUTS = new Map(read('data/cut-chaser/standards-citations.csv').trim().split('\n').slice(1).map((l) => l.split(',')).map((r) => [r.slice(0, 4).join('|'), r.slice(4, 10)]));
const pairs = EVENTS.flatMap((event) => ['10U', '11-12', '13-14', '15-16', '17-18'].flatMap((age) => ['F', 'M'].flatMap((g) => {
  const cut = (c) => CUTS.get([c, age, g, nameIn(event, c).toLowerCase()].join('|'));
  const [y, m] = [cut('scy'), cut('lcm')];
  return y && m ? y.map((t, i) => ({ event, off: (100 * (convert(parseTime(t), event, 'scy', 'lcm') - parseTime(m[i]))) / parseTime(m[i]) })) : [];
})));

describe('swim time converter', () => {
  it("the browser's time.js is current", () => assert.equal(read('assets/cut-chaser/domain/time.js'), browserFile()));

  // Worked by hand from the published table, not from the code.
  for (const [t, event, from, to, want] of [
    ['1:00.00', '100 free', 'scy', 'lcm', '1:08.20'], // 66.60 + 1.60
    ['1:00.00', '100 free', 'scy', 'scm', '1:06.60'],
    ['1:08.20', '100 free', 'lcm', 'scy', '1:00.00'],
    ['30.00', '50 fly', 'scy', 'lcm', '34.00'], // 33.30 + 0.70
    ['30.00', '50 back', 'scy', 'lcm', '33.90'], // 33.30 + 0.60
    ['2:30.00', '200 breast', 'scy', 'lcm', '2:50.50'], // 166.50 + 4.00
    ['2:30.00', '200 breast', 'scm', 'lcm', '2:34.00'],
    ['5:00.00', '400 im', 'scy', 'lcm', '5:39.40'], // 333.00 + 6.40
    ['5:39.40', '400 im', 'lcm', 'scy', '5:00.00'],
    ['5:39.40', '400 im', 'lcm', 'scm', '5:33.00'],
    ['6:00.00', '500 free', 'scy', 'lcm', '5:21.30'], // x 0.8925, no turns added
    ['6:00.00', '500 free', 'scy', 'scm', '5:15.00'], // x 0.875
    ['5:15.00', '500 free', 'scm', 'scy', '6:00.00'],
    ['5:15.00', '500 free', 'scm', 'lcm', '5:21.40'],
    ['10:00.00', '1000 free', 'scm', 'lcm', '10:12.80'],
    ['20:00.00', '1650 free', 'scy', 'lcm', '20:24.00'], // x 1.02
    ['20:00.00', '1650 free', 'scy', 'scm', '19:56.40'], // x 0.997
    ['20:24.00', '1650 free', 'lcm', 'scm', '20:00.00'],
    ['1:10.00', '100 im', 'scy', 'scm', '1:17.70'],
  ]) it(`${t} ${event} ${from} to ${to} is ${want}`, () => assert.equal(conv(t, event, from, to), want));

  it('there and back lands within a hundredth', () => {
    for (const event of EVENTS) for (const from of ['scy', 'lcm', 'scm']) for (const to of ['scy', 'lcm', 'scm']) {
      if (from === to || (event === '100 im' && [from, to].includes('lcm'))) continue;
      for (const cs of [3123, 6532, 40007]) {
        const back = convert(convert(cs, event, from, to), event, to, from);
        assert.ok(Math.abs(back - cs) <= 1, `${event} ${from} ${to} ${cs} ${back}`);
      }
    }
  });
  it('handles bad and impossible input', () => {
    for (const time of ['', 'fast', '0', '1:75.00', undefined]) assert.ok(convertTyped({ time, event: '100 free', from: 'scy' }).error);
    assert.ok(convertTyped({ time: '1:20', event: '100 im', from: 'lcm' }).error);
    assert.ok(convertTyped({ time: '0.50', event: '100 free', from: 'lcm' }).error);
    assert.deepEqual(convertTyped({ time: '1:20', event: '100 im', from: 'scy' }).rows.map((r) => r.to), ['scm']);
    assert.equal(convertTyped({ time: '10532', event: '100 free', from: 'scy' }).cs, 6532);
  });

  it('the example rows are what the code returns', () => {
    const rows = [...page.matchAll(/<tr data-conv="([^"]+)">(.*?)<\/tr>/g)];
    assert.equal(rows.length, 5);
    for (const [, key, tr] of rows) {
      const [event, from, t, to] = key.split('|');
      assert.deepEqual(cells(tr).slice(1), [t, working(parseTime(t), event, from, to), conv(t, event, from, to)]);
      assert.ok(cells(tr)[0].startsWith(`${nameIn(event, from)}, ${from.toUpperCase()} to ${to.toUpperCase()}`));
    }
  });
  it('the formula table shows the factors the code uses', () => {
    const rows = [...page.split('<h2>The formula</h2>')[1].split('</table>')[0].matchAll(/<tr><td>.*?<\/tr>/g)].map((m) => cells(m[0]));
    const turn = (s) => (TURN[s] / 100).toFixed(2);
    const short = (label, s) => [label, `&times; 1.11, + ${turn(s)} per 50`, '&times; 1.11', `+ ${turn(s)} per 50`];
    const long = (d) => [`${d} yd / ${LONG[d].meters} m Free`, `&times; ${LONG[d].lcm / 1e4}`, `&times; ${LONG[d].scm / 1e4}`, `+ ${(LONG[d].turns / 100).toFixed(2)}`];
    assert.equal(TURN.im, TURN.free);
    assert.deepEqual(rows, [short('Free and IM', 'free'), short('Fly', 'fly'), short('Back', 'back'), short('Breast', 'breast'), long(500), long(1000), long(1650)]);
  });
  it('the comparison rows match USA Swimming’s cuts', () => {
    const rows = [...page.matchAll(/<tr data-check="([^"]+)">(.*?)<\/tr>/g)];
    assert.equal(rows.length, 6);
    for (const [, event, tr] of rows) {
      const a = (c) => CUTS.get(`${c}|11-12|F|${nameIn(event, c).toLowerCase()}`)[2];
      const got = convert(parseTime(a('scy')), event, 'scy', 'lcm');
      const gap = got - parseTime(a('lcm'));
      assert.deepEqual(cells(tr).slice(1), [a('scy'), formatTime(got), a('lcm'), `${(Math.abs(gap) / 100).toFixed(2)} ${gap < 0 ? 'faster' : 'slower'}`]);
    }
  });
  it('the accuracy figures match USA Swimming’s cuts', () => {
    const stat = (k) => page.match(new RegExp(`data-stat="${k}">([^<]+)<`))[1];
    const abs = pairs.map((p) => Math.abs(p.off)).sort((x, y) => x - y);
    const mean = (stroke) => { const o = pairs.filter((p) => p.event.endsWith(stroke)).map((p) => p.off); return o.reduce((x, y) => x + y) / o.length; };
    assert.equal(stat('n'), String(pairs.length));
    assert.equal(stat('median'), abs[pairs.length >> 1].toFixed(1));
    assert.equal(stat('fast'), String(Math.round((100 * pairs.filter((p) => p.off < 0).length) / pairs.length)));
    assert.equal(stat('back'), (-mean('back')).toFixed(1));
    for (const s of ['free', 'breast', 'fly', 'im']) assert.ok(mean(s) > mean('back'), s);
  });

  it('says it is an estimate and cites the method', () => {
    assert.ok(text(page.match(/<p class="lede">(.*?)<\/p>/s)[1]).includes('The answer is an estimate, not an official time.'));
    assert.ok(page.match(/<p class="lede">(.*?)<\/p>/s)[1].includes(SOURCE_URL));
    assert.ok(page.split('<h2>Sources</h2>')[1].includes(SOURCE_URL));
    assert.ok(read('assets/cut-chaser/converter.js').includes('`Estimate: ${row.working}`'));
  });
  it('offers every event and sends nothing', () => {
    assert.deepEqual([...page.matchAll(/<option value="(\d[^"]*)"/g)].map((m) => m[1]), EVENTS);
    assert.doesNotMatch(read('assets/cut-chaser/converter.js'), /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/);
    assert.doesNotMatch(page.match(/<form.*?>/)[0], /action=/);
  });
  it('FAQ structured data matches the visible questions, and its times are right', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
    assert.ok(shown[0][1].includes(`about ${conv('1:05.32', '100 free', 'scy', 'lcm')} in`));
    assert.ok(shown[1][1].includes(`roughly ${conv('6:10.00', '500 free', 'scy', 'lcm')} for`));
  });
  it('is in the sitemap and linked from the Cut Chaser pages', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/cut-chaser/swim-time-converter/</loc>'));
    for (const p of ['', 'find-swim-times/', 'times/scy-vs-lcm/']) assert.ok(read(`cut-chaser/${p}index.html`).includes('href="/cut-chaser/swim-time-converter/"'), p);
  });
});

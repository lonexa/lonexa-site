/**
 * /steady-increment/progressive-overload-app/ and vs-hevy/: the checked Jefit and Hevy facts stay
 * as read, the worked examples equal the app's own rules, and the questions match their markup.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { nextSession } from '../assets/steady-increment/progressive-overload.js';
import { plain } from './llms.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('steady-increment/progressive-overload-app/index.html');
const hevy = read('steady-increment/vs-hevy/index.html');
const rowsOf = (html) => Object.fromEntries([...html.matchAll(/<tr[^>]*>(<td>.*?)<\/tr>/g)].map((m) => {
  const [name, ...cells] = [...m[1].matchAll(/<td>(.*?)<\/td>/g)].map((c) => plain(c[1]));
  return [name, cells];
}));

describe('best progressive overload app', () => {
  it('keeps the facts read on 2 January 2027', () => {
    const rows = rowsOf(page);
    for (const [name, ...want] of [
      ['Picks your next weight and reps', /with Elite/, /with Pro/, /^Yes, free$/],
      ['Works in a plan you wrote', /^Yes, with Elite/, /^No, only in the program Trainer builds/, /^Yes$/],
      ['Weights you can actually load', /not stated/, /dumbbells, plates and bars you select/, /machine/],
      ['Free version', /2 routines/, /4 routines and 3 months/, /^Everything$/],
      ['Paid version (US)', /\$12\.99 a month or \$69\.99 a year/, /\$2\.99 a month, \$23\.99 a year or \$74\.99 once/, /^None/],
      ['iPhone', /^Yes$/, /^Yes$/, /^No$/],
      ['Watch app', /Wear OS/, /Wear OS/, /^No$/],
    ]) want.forEach((re, i) => assert.match(rows[name]?.[i] ?? '', re, `${name} ${i}`));
  });

  it('gives the app’s own answer in every worked example', () => {
    const examples = [...page.matchAll(/<tr data-next="([^"]+)">(.*?)<\/tr>/g)];
    assert.equal(examples.length, 4);
    for (const [, spec, row] of examples) {
      const [kind, weight, jump, low, sets] = spec.split(' ');
      const r = nextSession({ kind, unit: 'lb', size: 'medium', weight, jump, low, min: '8', max: '10', sets: sets.split(','), left: '' });
      const [last, next] = [...row.matchAll(/<td>(.*?)<\/td>/g)].map((c) => plain(c[1]));
      assert.ok(last.endsWith(`${weight} lb: ${sets.replaceAll(',', ', ')}`), last);
      assert.equal(next, `${r.weight} lb for ${r.reps}`);
    }
  });

  it('shows each marked-up question and answer on the page', () => {
    const faq = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'FAQPage');
    const text = plain(page.replace(/<script[\s\S]*?<\/script>/g, ''));
    for (const q of faq.mainEntity) {
      assert.ok(text.includes(q.name), q.name);
      assert.ok(text.includes(plain(q.acceptedAnswer.text)), q.name);
    }
  });

  it('says we make the app, when it was checked, and lists every outside link', () => {
    assert.match(plain(page), /We make Steady Increment/);
    assert.match(plain(page), /not affiliated with them/);
    const links = (s) => [...s.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.includes('ai.lonexa.'));
    const [body, sources] = page.split('<section id="sources">');
    for (const u of links(body)) assert.ok(links(sources).includes(u), u);
  });

  it('is linked from the app page', () => {
    assert.match(read('steady-increment/index.html'), /<a href="\/steady-increment\/progressive-overload-app\/">which progressive overload app/);
  });
});

describe('Hevy and Steady Increment', () => {
  it('no longer says Hevy Trainer ignores your equipment, and leaves no bare dash', () => {
    assert.doesNotMatch(plain(hevy), /no model of the equipment/);
    for (const [name, cells] of Object.entries(rowsOf(hevy))) for (const c of cells) assert.doesNotMatch(c, /^[—–-]?$/, name);
  });
});

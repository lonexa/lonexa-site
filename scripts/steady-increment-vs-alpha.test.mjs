/**
 * /steady-increment/vs-alpha-progression/: the rows that used to be wrong stay
 * right, every outside link is a listed source, and no Steady Increment page
 * says other apps can't do what Alpha Progression does.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('steady-increment/vs-alpha-progression/index.html');
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&mdash;/g, '—').replace(/\s+/g, ' ').trim();
const rows = Object.fromEntries([...page.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => [text(m[1]), [text(m[2]), text(m[3])]]));

/** [row, Alpha Progression, Steady Increment]: from its own pages, read 2026-12-29. */
const PINNED = [
  ['Weight and reps for your next set', /^Yes, with Pro/, /^Yes, free/],
  ['Snapped to loadable weights', /^Yes, with Pro/, /^Yes, free/],
  ['Plate calculator for the plates you have', /^Yes, with Pro/, /^Yes, free/],
  ['Multiple gyms with separate equipment', /^Yes, with Pro/, /^Yes, free/],
  ['Builds a plan around you', /^Yes, with Pro/, /^No\./],
  ['Learns each machine’s increment from your log', /^Not stated/, /^Yes/],
  ['Names the stall remedy', /^Not stated/, /^Names which of three/],
  ['Machine cardio with its own progression', /^Not stated/, /^5 machines/],
  ['Partner’s training, set by set', /^Not stated/, /^Yes/],
  ['Imports from other apps', /^No$/, /Alpha Progression, Strong, Hevy/],
  ['What you get free', /Unlimited logging, your own plans.*No recommendations, no charts/, /^Everything/],
  ['Export your data', /^Yes, free/, /^Yes, free/],
];

describe('Steady Increment vs Alpha Progression', () => {
  it('keeps the checked rows', () => {
    for (const [name, theirs, ours] of PINNED) {
      assert.ok(rows[name], `missing row: ${name}`);
      assert.match(rows[name][0], theirs, name);
      assert.match(rows[name][1], ours, name);
    }
  });

  it('never leaves a bare dash where a claim should be', () => {
    for (const [name, cells] of Object.entries(rows)) for (const c of cells) assert.doesNotMatch(c, /^[—–-]?$/, name);
  });

  it('says who should stay, when it was checked and that it is not affiliated', () => {
    const t = text(page);
    assert.match(t, /checked \d+ \w+ 20\d\d on its own pages/);
    assert.match(t, /You are better off with Alpha Progression if/);
    assert.match(t, /this page is not affiliated with it/);
    const links = (s) => [...s.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.includes('ai.lonexa.'));
    const [body, sources] = page.split('<h2 id="sources">');
    for (const u of links(body)) assert.ok(links(sources).includes(u), u);
    assert.ok(links(sources).filter((u) => u.includes('alphaprogression')).length >= 4);
  });

  it('puts no price on Steady Increment', () => {
    for (const [name, [, ours]] of Object.entries(rows)) assert.doesNotMatch(ours, /\$/, name);
  });

  it('has no Steady Increment page claiming every other app only logs', () => {
    const dirs = readdirSync(new URL('../steady-increment/', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${d.name}/`);
    for (const d of ['', ...dirs]) assert.doesNotMatch(read(`steady-increment/${d}index.html`), /every other lifting app|the number is usually useless/i, d || 'app page');
  });
});

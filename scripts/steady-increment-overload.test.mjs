/**
 * /steady-increment/progressive-overload-calculator/: its answers against the
 * app's own source, against the rule written out separately here, odd input, and
 * what the page says.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { jumpCeilingFor, repExtensionFor } from '../assets/steady-increment/engine/machine.js';
import { recommend } from '../assets/steady-increment/engine/progression.js';
import * as po from '../assets/steady-increment/progressive-overload.js';
import { FILES, appIsHere } from './steady-increment-calculators.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const SLUG = 'progressive-overload-calculator';
const page = read(`steady-increment/${SLUG}/index.html`);
const base = { kind: 'barbell', unit: 'lb', weight: '185', jump: '2.5', low: '45', min: '8', max: '10', sets: ['10', '10', '10'] };
const next = (more = {}) => po.nextSession({ ...base, ...more });
const says = (r, basis, weight, reps) => assert.deepEqual([r.basis, r.weight, r.reps], [basis, weight, reps]);

/** Every mix of equipment, unit, jump, weight, range, sets and reps left worth trying. */
const GEAR = [
  ['barbell', 'lb', ['2.5', '1.25', '0.5', '5'], '45', ['45', '95', '185', '187.5', '312']],
  ['barbell', 'kg', ['1.25', '0.5', '0.25', '2.5'], '20', ['20', '42.5', '80', '101', '142.25']],
  ['dumbbell', 'lb', ['5', '2.5'], '5', ['5', '12.5', '50']],
  ['dumbbell', 'kg', ['2', '1'], '2', ['2', '9', '24']],
  ['machine', 'lb', ['10', '5', '15'], '10', ['10', '50', '85', '100', '187.5']],
  ['machine', 'kg', ['5', '2.5'], '5', ['5', '27.5', '60']],
  ['smith machine', 'lb', ['2.5', '5'], '25', ['25', '75', '165']],
  ['smith machine', 'kg', ['1.25'], '11', ['11', '61', '100']],
];
const RANGES = [[8, 10], [5, 5], [6, 12], [1, 3], [2, 2], [3, 5]];
const LEFT = ['', '0', '1', '3'];
function* cases() {
  for (const [kind, unit, jumps, low, weights] of GEAR) {
    for (const size of kind.includes('machine') ? ['small', 'medium', 'large'] : ['medium']) {
      for (const jump of jumps) for (const weight of weights) for (const [min, max] of RANGES) {
        const done = [[max, max, max], [max, max, max - 1], [max + 3, max], [max + 7, max + 6], [min, min], [max, min - 1], [max, min - 2], [min, min - 3, min], [1]];
        for (const sets of done.filter((d) => d.every((n) => n > 0))) for (const left of LEFT) {
          yield { kind, unit, size, jump, low, weight, min: String(min), max: String(max), sets: sets.map(String), left };
        }
      }
    }
  }
}

/** The rule as the page explains it, worked out without the app's code. */
function byHand(c) {
  const at = Number(c.weight);
  const min = Number(c.min);
  const max = Number(c.max);
  const low = Number(c.low);
  const stack = c.kind.includes('machine');
  const step = Number(c.jump) * (['barbell', 'smith machine'].includes(c.kind) ? 2 : 1);
  const loads = [];
  for (let i = 0; low + i * step <= at + 3 * step; i++) loads.push(low + i * step);
  const up = loads.find((x) => x > at + 1e-6);
  const down = loads.filter((x) => x < at - 1e-6).at(-1);
  const worst = Math.min(...c.sets.map(Number));
  const spare = c.left !== '0';
  if (worst >= max && spare) {
    const limit = { small: [0.06, 6], medium: [0.1, 4], large: [0.12, 2] }[c.size];
    if (stack && Math.round(((up - at) / at) * 1e4) / 1e4 > limit[0] && worst < max + limit[1]) return ['extend_reps', at, worst + 1];
    return ['add_weight', up, min];
  }
  if (worst >= max) return ['hold', at, max];
  if (worst < min - 1 && down != null) return ['back_off', down, min];
  return ['add_reps', at, Math.max(min, worst + 1)];
}

describe('the answers', () => {
  it('equal the app’s own source over every mix of inputs', { skip: !appIsHere && 'app repo not checked out' }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'overload-'));
    after(() => rmSync(dir, { recursive: true, force: true }));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const app = fileURLToPath(new URL('../../exerciseapp/', import.meta.url));
    for (const f of FILES) {
      const ts = execFileSync('git', ['-C', app, 'show', `origin/master:mobile/src/engine/${f}.ts`], { encoding: 'utf8' });
      writeFileSync(join(dir, `${f}.js`), stripTypeScriptTypes(ts).replace(/from '\.\/(\w+)'/g, "from './$1.js'"));
    }
    const engine = await import(pathToFileURL(join(dir, 'progression.js')));
    const inc = await import(pathToFileURL(join(dir, 'increments.js')));
    const machine = await import(pathToFileURL(join(dir, 'machine.js')));
    let n = 0;
    for (const c of cases()) {
      const plates = ['barbell', 'smith machine'].includes(c.kind);
      const rule = machine.ruleForEquipment(c.kind);
      const want = engine.recommend({
        history: [{ workoutId: 'w', performedAt: 0, gymId: null, sets: c.sets.map((r, i) => ({ weight: Number(c.weight), reps: Number(r), rir: c.left !== '' && i === c.sets.length - 1 ? Number(c.left) : null, isWarmup: false, completedAt: 0 })) }],
        targetSets: c.sets.length,
        repRange: { min: Number(c.min), max: Number(c.max) },
        targetRir: c.left === '' ? null : 1,
        // As the app stores a gym: a bar with its plates, or a step from the lightest weight.
        increment: plates ? inc.barbellProfile(Number(c.low), [Number(c.jump)]) : { ...inc.defaultIncrementFor(c.kind, c.unit), step: Number(c.jump), minWeight: Number(c.low) },
        rule,
        sizeClass: rule === 'stack_double_progression' ? c.size : null,
        equipment: c.kind,
        unit: c.unit,
      });
      const got = po.nextSession(c);
      assert.deepEqual([got.basis, got.weight, got.reps, got.sets], [want.basis, want.weight, want.reps, want.targets.length], JSON.stringify(c));
      n++;
    }
    assert.ok(n > 10000, `${n} cases`);
  });

  it('equal the rule written out by hand', () => {
    for (const c of cases()) {
      const got = po.nextSession(c);
      const [basis, weight, reps] = byHand(c);
      assert.deepEqual([got.basis, got.reps], [basis, reps], JSON.stringify(c));
      assert.ok(Math.abs(got.weight - weight) < 1e-6, `${got.weight} not ${weight}: ${JSON.stringify(c)}`);
    }
  });

  it('are never blank, and never say to load something lighter than the bar or lightest weight', () => {
    for (const c of cases()) {
      const got = po.nextSession(c);
      assert.doesNotMatch(po.answerHtml(got), /NaN|undefined|null|Infinity/);
      assert.ok(got.weight >= Number(c.low));
      assert.ok(got.down == null || (got.down < got.weight && got.down >= Number(c.low)));
    }
  });

  it('give the hand-worked cases, in pounds and kilograms', () => {
    says(next(), 'add_weight', 190, 8);
    says(next({ jump: '1.25' }), 'add_weight', 187.5, 8);
    says(next({ jump: '0.5' }), 'add_weight', 186, 8);
    says(next({ jump: '5' }), 'add_weight', 195, 8);
    says(next({ unit: 'kg', weight: '80', jump: '1.25', low: '20' }), 'add_weight', 82.5, 8);
    says(next({ unit: 'kg', weight: '80', jump: '0.25', low: '20' }), 'add_weight', 80.5, 8);
    says(next({ unit: 'kg', weight: '82,5', jump: '1,25', low: '20' }), 'add_weight', 85, 8);
    says(next({ sets: ['10', '10', '9'] }), 'add_reps', 185, 10);
    says(next({ sets: ['8', '8', '7'] }), 'add_reps', 185, 8);
    says(next({ sets: ['8', '7', '6'] }), 'back_off', 180, 8);
    says(next({ left: '0' }), 'hold', 185, 10);
    says(next({ left: '1' }), 'add_weight', 190, 8);
    says(next({ min: '5', max: '5', sets: Array(5).fill('5') }), 'add_weight', 190, 5);
  });

  it('wait out a big jump on a machine, then take it', () => {
    const m = { kind: 'machine', jump: '10', low: '10', weight: '50' };
    says(next(m), 'extend_reps', 50, 11);
    says(next({ ...m, sets: ['14', '14'] }), 'add_weight', 60, 8);
    says(next({ ...m, weight: '100' }), 'add_weight', 110, 8);
    says(next({ ...m, weight: '100', size: 'small' }), 'extend_reps', 100, 11);
    assert.match(po.reason(next(m)), /20% heavier/);
  });

  it('what it says about a bad next session is the rule’s own answer to one', () => {
    for (const c of cases()) {
      const got = po.nextSession(c);
      if (Number(c.min) <= 2) { assert.equal(got.down, null); continue; }
      const later = po.nextSession({ ...c, weight: String(got.weight), sets: c.sets.map(() => String(Number(c.min) - 2)), left: '' });
      assert.equal(got.down, later.basis === 'back_off' ? later.weight : null, JSON.stringify(c));
      const close = po.nextSession({ ...c, weight: String(got.weight), sets: c.sets.map(() => String(Number(c.min) - 1)), left: '' });
      assert.deepEqual([close.weight, close.reps], [got.weight, Number(c.min)]);
    }
  });

  it('start each kind of equipment on what the app assumes for it', () => {
    assert.deepEqual(po.defaults('barbell', 'lb'), { jump: '2.5', low: '45' });
    assert.deepEqual(po.defaults('barbell', 'kg'), { jump: '1.25', low: '20' });
    assert.deepEqual(po.defaults('smith machine', 'lb'), { jump: '2.5', low: '25' });
    assert.deepEqual(po.defaults('dumbbell', 'kg'), { jump: '2', low: '2' });
    assert.deepEqual(po.defaults('machine', 'lb'), { jump: '10', low: '10' });
  });
});

describe('empty and odd input', () => {
  it('says what to fix', () => {
    const wrong = {
      weight: ['', '0', 'abc', '-5', '5000', '40', undefined], jump: ['', '0', 'x', '0.001', undefined], low: ['', '0', 'x', undefined],
      min: ['', '0', '8.5', '11', undefined], max: ['', '0', 'x', '7', '99', undefined],
    };
    for (const [field, values] of Object.entries(wrong)) {
      for (const v of values) assert.ok(next({ [field]: v }).problem, `${field} ${v}`);
    }
    assert.match(next({ sets: ['10', '', '9'] }).problem, /set 2/);
    assert.match(next({ sets: ['10', '9.5'] }).problem, /set 2/);
    assert.match(next({ sets: ['10', '0'] }).problem, /Set 2 has no full reps/);
    assert.equal(po.answerHtml(next({ weight: '' })), '<p class="calc-answer">Enter the weight you used last time.</p>');
  });
});

describe('the page', () => {
  const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&');

  it('starts on the answer the code gives', () => {
    assert.ok(page.includes(po.answerHtml(next())));
    for (const [id, v] of [['weight', po.EXAMPLES.lb], ['jump', '2.5'], ['low', '45'], ['min', '8'], ['max', '10']]) assert.ok(page.includes(`id="po-${id}" type="text" inputmode="${['min', 'max'].includes(id) ? 'numeric' : 'decimal'}" value="${v}"`), id);
    assert.equal(page.match(/data-set="/g).length, po.MAX_SETS);
  });

  it('the worked example is right, even with the whole history the app would have', () => {
    const rows = [...page.matchAll(/data-calc="\d"><td>(\d+) lb: <span class="num">([\d, ]+)<\/span><\/td><td><strong class="num">(.*?)<\/strong> <span class="bw-note">(.*?)<\/span>/g)];
    assert.equal(rows.length, 4);
    const history = [];
    for (const [, weight, sets, shown, why] of rows) {
      const done = sets.split(', ');
      const r = next({ weight, sets: done });
      assert.deepEqual([shown, why], [`${r.weight} lb &times; ${r.reps}`, po.reason(r)]);
      history.unshift({ workoutId: weight, performedAt: 0, gymId: null, sets: done.map((n) => ({ weight: Number(weight), reps: Number(n), rir: null, isWarmup: false, completedAt: 0 })) });
      const app = recommend({ history, targetSets: 3, repRange: { min: 8, max: 10 }, increment: { kind: 'step', step: 5, minWeight: 45, maxWeight: null } });
      assert.deepEqual([app.weight, app.reps], [r.weight, r.reps]);
    }
    rows.slice(1).forEach((row, i) => assert.equal(`${row[1]} lb`, rows[i][3].split(' &times;')[0]));
  });

  it('gives the app’s own limits for a big jump', () => {
    const shown = [...page.matchAll(/data-jump="(\w+)">(\d+)%/g)];
    assert.equal(shown.length, 3);
    for (const [, size, pct] of shown) {
      assert.equal(Number(pct), Math.round(jumpCeilingFor(size) * 100));
      assert.ok(repExtensionFor(size) > 0);
    }
  });

  it('has one tagged Play button, says free, and is linked both ways and in the sitemap', () => {
    const links = page.match(/href="https:\/\/play\.google\.com[^"]*"/g);
    assert.equal(links.length, 1);
    assert.ok(links[0].endsWith(`steady-increment-${SLUG}"`));
    assert.match(page, /Every feature is free/);
    assert.ok(page.includes(`<link rel="canonical" href="https://lonexa.ai/steady-increment/${SLUG}/">`));
    assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/steady-increment/${SLUG}/</loc>`));
    for (const other of ['', 'progressive-overload-app/', 'one-rep-max-calculator/', 'plate-calculator/']) {
      assert.ok(page.includes(`href="/steady-increment/${other}"`), other);
      assert.ok(read(`steady-increment/${other}index.html`).includes(`href="/steady-increment/${SLUG}/"`), other);
    }
    assert.match(page, /<noscript><p><strong>This calculator needs JavaScript/);
  });

  it('the FAQ markup matches the questions shown', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const seen = [...page.split('<section id="faq"')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [plain(q), plain(a)]);
    assert.equal(seen.length, 4);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), seen);
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(read('assets/steady-increment/progressive-overload.js'), /fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/);
  });
});

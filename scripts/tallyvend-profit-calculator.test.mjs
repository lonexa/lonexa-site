/**
 * /tallyvend/vending-machine-profit-calculator/: the calculator runs the app's
 * code, every example is what it returns, odd input is refused, and the form
 * sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe as group, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEALS, FIELDS, describe, parseAmount, profit, readForm, usd } from '../assets/tallyvend/profit-calculator.js';
import { FILES, browserFile } from './tallyvend-profit-calculator.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('tallyvend/vending-machine-profit-calculator/index.html');
const APP = fileURLToPath(new URL('../lonexa-tallyvend/', ROOT));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&divide;/g, '÷').replace(/\s+/g, ' ').trim();

const BASE = { items: '200', price: '2.00', cost: '0.90', thrown: '5', cardShare: '60', cardFee: '6', deal: 'pct_gross', share: '10', rent: '50', reader: '10', other: '40', machine: '2500', hours: '5' };
const run = (change = {}) => profit(readForm({ ...BASE, ...change }).values);
const EXAMPLES = { base: {}, dearer: { price: '2.25' }, costlier: { cost: '1.00' }, bigShare: { share: '20' }, slower: { items: '150' } };

group('vending machine profit calculator', () => {
  for (const f of FILES) {
    it(`${f}.ts is the app's file byte for byte`, { skip: !existsSync(APP) && 'app repo not checked out' }, () => {
      assert.equal(read(`scripts/tallyvend/${f}.ts`), execFileSync('git', ['show', `origin/main:src/domain/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
    });
    it(`the browser's ${f}.js is current`, () => assert.equal(read(`assets/tallyvend/domain/${f}.js`), browserFile(f)));
  }

  it('matches sums worked out by hand', () => {
    // 200 x 2.00 = 400; 205 x 0.90 = 184.50; 6% of 240 = 14.40; 10% of 400 = 40; then 10 and 40.
    const r = run();
    assert.deepEqual([r.sales, r.product, r.cardFee, r.location, r.appProfit, r.left], [40000, 18450, 1440, 4000, 16110, 11110]);
    assert.deepEqual([r.payback, r.perHour, r.ofSales], [23, 2222, 28]); // 2500 / 111.10 = 22.5; 111.10 / 5; 111.10 / 400
    assert.equal(run({ deal: 'pct_net' }).location, 3856); // 10% of 400 - 14.40
    assert.equal(run({ deal: 'flat_monthly' }).location, 5000);
    assert.equal(run({ deal: 'none' }).left, 15110);
  });

  it("gives the profit on the app's own page: December, one snack machine", () => {
    // 187.00 cash + 98.50 card, 6%, 82.00 of product, 15% of gross.
    const r = run({ items: '1', price: '285.50', cost: '82', thrown: '', cardShare: '34.5', share: '15', reader: '', other: '' });
    assert.deepEqual([r.card, r.cardFee, r.location, r.appProfit], [9850, 591, 4283, 15476]);
    assert.ok(read('tallyvend/index.html').includes('$154.76'));
  });

  it('break-even is the fewest items that cover the month, for every deal', () => {
    for (const deal of DEALS) {
      for (const change of [{}, { price: '1.25', cost: '0.55' }, { cardFee: '7.5', cardShare: '83' }, { share: '25' }, { other: '312.37' }]) {
        const { breakEven: n } = run({ ...change, deal });
        assert.ok(n > 1, `${deal} ${JSON.stringify(change)}`);
        assert.ok(run({ ...change, deal, items: String(n) }).left >= 0);
        assert.ok(run({ ...change, deal, items: String(n - 1) }).left < 0);
      }
    }
    assert.equal(run({ price: '1.00', cost: '1.00' }).breakEven, null);
    assert.equal(run({ thrown: '', reader: '', other: '' }).breakEven, 0);
  });

  it('says plainly when a machine loses money or only breaks even', () => {
    const loss = describe(readForm({ ...BASE, items: '40' }).values);
    assert.match(loss.head, /^−\$/);
    assert.match(loss.tail, /loses money/);
    assert.ok(loss.notes.some((n) => /never pays for itself/.test(n)));
    assert.match(describe(readForm({ ...BASE, items: '1', price: '1', cost: '1', thrown: '', cardFee: '', deal: 'none', reader: '', other: '' }).values).tail, /breaks even/);
    assert.ok(describe(readForm({ ...BASE, price: '0.90' }).values).notes.some((n) => /none at these prices/.test(n)));
    for (const text of [describe(readForm({ ...BASE, machine: '', hours: '' }).values).notes.join(' ')]) assert.doesNotMatch(text, /pay|hour/);
  });

  it('refuses bad boxes and names them; empty costs are zero', () => {
    for (const [typed, cents] of [['2,500', 250000], ['$1,234.50', 123450], ['.5', 50], ['12.', 1200], ['0', 0]]) assert.equal(parseAmount(typed), cents, typed);
    for (const typed of ['1,5', 'abc', '-5', '1.234', '1e5', '.', '1234567']) assert.ok(Number.isNaN(parseAmount(typed)), typed);
    for (const [name, label] of FIELDS) {
      const deal = name === 'rent' ? 'flat_monthly' : 'pct_gross';
      for (const bad of ['x', '-1']) {
        const r = readForm({ ...BASE, deal, [name]: bad });
        assert.equal(r.field, name);
        assert.ok(r.error.startsWith(label));
      }
    }
    for (const name of ['items', 'price', 'cost']) assert.equal(readForm({ ...BASE, [name]: '' }).field, name);
    for (const name of ['items', 'price']) assert.equal(readForm({ ...BASE, [name]: '0' }).field, name);
    assert.equal(readForm({ ...BASE, cardFee: '101' }).field, 'cardFee');
    assert.equal(readForm({ ...BASE, deal: 'other' }).field, 'deal');
    assert.equal(readForm({ ...BASE, rent: 'x' }).error, undefined, 'a hidden box is ignored');
    const bare = { items: '10', price: '2', cost: '1', deal: 'none' };
    assert.equal(profit(readForm(bare).values).left, 1000);
  });

  it('every marked figure is what the calculator returns', () => {
    const minus = new Set(['product', 'cardFee', 'location', 'reader', 'other']);
    const marks = [...page.matchAll(/data-calc="(\w+)\.(\w+)">([^<]*)</g)];
    assert.equal(marks.length, page.match(/data-calc=/g).length);
    for (const [, ex, key, shown] of marks) {
      let want;
      if (ex === 'fee') want = `${Number((2.5 + (10 / Number(key)) * 100).toFixed(2))}%`;
      else if (key === 'machine') want = '$2,500';
      else {
        const n = run(EXAMPLES[ex])[key];
        want = key === 'payback' ? String(n) : key === 'ofSales' ? `${n}%` : usd(minus.has(key) ? -n : n);
      }
      assert.equal(shown, want, `${ex}.${key}`);
    }
  });

  it('the form starts on the example', () => {
    for (const [name] of FIELDS) assert.equal(page.match(new RegExp(`data-field="${name}"[^>]*value="([^"]*)"`))[1], BASE[name], name);
    assert.deepEqual([...page.matchAll(/<option value="(\w+)"/g)].map((m) => m[1]), DEALS);
    assert.match(page, /<option value="pct_gross" selected>/);
  });

  it('says the numbers are made up, and what is left out', () => {
    const text = plain(page);
    for (const s of ['The starting numbers are made up.', "aren't an average", 'Income tax, loan interest', "Your time isn't taken off.", "Prices don't include sales tax.", 'not tax or accounting advice']) assert.ok(text.includes(s), s);
  });

  it('sends and stores nothing', () => {
    const form = page.slice(page.indexOf('<form'), page.indexOf('</form>'));
    assert.doesNotMatch(form, /\s(action|method|name)=|type="submit"/);
    assert.doesNotMatch(read('assets/tallyvend/profit-calculator.js') + page, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
  });

  it("the structured data repeats the questions, the app's price is right, and other pages link here", () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const onPage = [...page.slice(page.indexOf('<section id="faq">')).matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
    assert.deepEqual([...new Set([...page.matchAll(/US\$([\d.]+)/g)].map((m) => m[1]))], ['9.99']);
    for (const f of ['index.html', 'tallyvend/index.html', 'tallyvend/collection-sheet/index.html']) assert.ok(read(f).includes('href="/tallyvend/vending-machine-profit-calculator/"'), f);
  });

  it('uses the Google Play name, and gives the installed name once', () => {
    assert.ok(page.includes('<a href="/tallyvend/">Vending Machine Profit Tracker</a>'));
    const installed = 'Once installed, it is called Tallyvend on your phone.';
    assert.ok(page.includes(installed));
    assert.ok(!page.replace(installed, '').includes('Tallyvend'));
  });
});

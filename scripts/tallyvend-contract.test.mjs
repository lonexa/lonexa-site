/**
 * /tallyvend/vending-machine-contract-template/: the Word file says exactly what
 * the page says, every amount is what the app's code returns, the contract offers
 * the app's four commission choices, and filling it in sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { inflateRawSync } from 'node:zlib';

import { checks, printed } from '../assets/tallyvend/contract.js';
import { DOCX, PDF, contractHtml, figures, gymStatement } from './tallyvend-contract.mjs';

/** The app's repo, checked out next to this one. */
const APP = new URL('../../lonexa-tallyvend/', import.meta.url);
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const page = read('tallyvend/vending-machine-contract-template/index.html');
const decode = (s) =>
  s.replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&#9744;/g, '☐').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const letters = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/\s/g, '');
const faqText = (h) => decode(h.replace(/<[^>]+>/g, '')).replace(/’/g, "'").trim();

/** One file out of a zip, found through its central directory. */
function unzip(buf, name) {
  const end = buf.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  let at = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i -= 1) {
    const nameLength = buf.readUInt16LE(at + 28);
    if (buf.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      const local = buf.readUInt32LE(at + 42);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + buf.readUInt32LE(at + 20));
      return (buf.readUInt16LE(at + 10) === 8 ? inflateRawSync(data) : data).toString('utf8');
    }
    at += 46 + nameLength + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  throw new Error(name + ' is not in the file');
}

describe('vending machine contract template', () => {
  const contract = contractHtml(page);

  it('the Word file has the same words as the page', () => {
    const word = unzip(readFileSync(DOCX), 'word/document.xml');
    assert.equal(letters(word.slice(word.indexOf('<w:body>'))), letters(contract));
  });

  it('the PDF is there and has two pages', () => {
    const pdf = readFileSync(PDF, 'latin1');
    assert.ok(pdf.startsWith('%PDF'));
    assert.equal(Math.max(...[...pdf.matchAll(/\/Count (\d+)/g)].map((m) => Number(m[1]))), 2);
  });

  it('has parts 1 to 15 in order, and offers the four ways the app works out a commission', () => {
    assert.deepEqual([...contract.matchAll(/<h3>(\d+)\./g)].map((m) => Number(m[1])), Array.from({ length: 15 }, (_, i) => i + 1));
    const choices = contract.match(/<p class="choices">(.*?)<\/p>/s)[1].split('<br>');
    assert.equal(choices.length, 4);
    [/% of all sales, cash and card/, /% of sales after card processing fees/, /flat rent each month/, /No payment/].forEach((want, i) => assert.match(choices[i], want));
  });

  it('every marked amount is what the app’s code returns, and no other amount appears', () => {
    const want = figures();
    const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="([\w.]+)"[^>]*>(.*?)<\/\1>/g)];
    assert.equal(marks.length, 17 + 26);
    for (const [, , key, inner] of marks) assert.equal(inner, want[key], key);
    const rest = page.slice(page.indexOf('<body')).replace(/<(\w+)[^>]*\bdata-calc=[^>]*>.*?<\/\1>/g, '');
    assert.deepEqual([...new Set(rest.match(/\$\d[\d.,]*\d/g))].sort(), ['$50', '$9.99']);
  });

  it('statement.ts is the app’s file byte for byte', { skip: !existsSync(APP) && 'app repo not checked out' }, () => {
    assert.equal(read('scripts/tallyvend/statement.ts'), execFileSync('git', ['show', 'origin/main:src/domain/statement.ts'], { cwd: APP, encoding: 'utf8' }));
  });

  it('the worked example shows the same table as the statement the app prints', () => {
    const cells = (html) => [...html.matchAll(/<tr>(.*?)<\/tr>/gs)].map((tr) => [...tr[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]));
    const shown = [...page.matchAll(/<table class="statement">(.*?)<\/table>/gs)].map((m) => cells(m[1]));
    assert.equal(shown.length, 2);
    ['pct_gross', 'pct_net'].forEach((kind, i) => {
      const { html } = gymStatement(kind);
      assert.match(html, kind === 'pct_gross' ? /Terms: 10% of gross sales\./ : /Terms: 10% of sales after card fees\./);
      assert.deepEqual(shown[i], cells(html), kind);
    });
  });

  it('explains every part, the parties and the signatures in one sentence each, off the printed contract', () => {
    const article = page.slice(page.indexOf('<article'), page.indexOf('</article>'));
    const notes = [...article.matchAll(/<p class="why">(.*?)<\/p>/g)].map((m) => m[1]);
    assert.equal(notes.length, 17);
    for (const n of notes) assert.match(n, /^[^.?!]+\.$/);
    assert.equal((article.match(/<\/h3>\s*<p class="why">/g) ?? []).length, 15);
    assert.ok(!contract.includes('class="why"'));
    assert.match(read('assets/tallyvend/contract.css').split('@media print')[1], /\.contract \.why[^{]*\{ display: none; \}/);
  });

  it('every blank and tick box can be filled in, and is named for a screen reader', () => {
    const blanks = contract.match(/<span class="blank"[^>]*>/g);
    assert.equal(blanks.length, 36);
    const names = blanks.filter((b) => !b.includes('data-more')).map((b) => b.match(/data-label="([^"]+)"/)[1]);
    assert.equal(new Set(names).size, 35);
    // No ruled line or box is left outside one.
    assert.doesNotMatch(contract.replace(/<span class="(blank|box)"[^>]*>.*?<\/span>/g, ''), /__|&#9744;/);
    const groups = [...contract.matchAll(/<label><span class="box" data-group="(\w+)"/g)].map((m) => m[1]);
    assert.equal(groups.length, contract.split('class="box"').length - 1);
    assert.deepEqual(groups.reduce((n, g) => ({ ...n, [g]: (n[g] ?? 0) + 1 }), {}), { pay: 4, tax: 2, after: 2, rivals: 2, email: 2 });
  });

  it('prints what was typed without doubling the $ or %', () => {
    assert.equal(printed(' $1,000,000 ', 'money'), '1,000,000');
    assert.equal(printed('12.5 %', 'percent'), '12.5');
    assert.equal(printed('  Main St Gym\n12 Main St '), 'Main St Gym\n12 Main St');
    assert.equal(printed('   ', 'money'), '');
    assert.equal(printed(undefined), '');
  });

  it('points out a payment part that is empty, wrong or says two things', () => {
    const base = { pay: 'gross', gross: '10', net: '', rent: '', day: '10', empty: 0 };
    assert.deepEqual(checks(base), []);
    assert.deepEqual(checks({ ...base, pay: 'none', gross: '' }), []);
    assert.deepEqual(checks({ ...base, pay: 'rent', gross: '', rent: '1,050.00' }), []);
    const one = (over, want) => {
      const got = checks({ ...base, ...over });
      assert.equal(got.length, 1, JSON.stringify([over, got]));
      assert.match(got[0], want);
    };
    one({ pay: null, gross: '' }, /tick one of the four/);
    for (const gross of ['', '0', '101', 'ten', '-5']) one({ gross }, /percent above 0/);
    for (const rent of ['', '0', 'fifty', '1,0', '5.']) one({ pay: 'rent', gross: '', rent }, /plain amount/);
    one({ rent: '50' }, /didn’t tick/);
    for (const day of ['0', '32', 'tenth']) one({ day }, /1 to 31/);
    one({ empty: 1 }, /^1 blank is still empty\. It prints/);
    one({ empty: 3 }, /^3 blanks are still empty\. They print/);
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(page, /<form|<input|<textarea/);
    assert.doesNotMatch(read('assets/tallyvend/contract.js') + page, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image|location\./);
  });

  it('has one Play button, with this page’s referrer', () => {
    assert.deepEqual([...page.matchAll(/play\.google\.com[^"]*/g)].map((m) => m[0]), [
      'play.google.com/store/apps/details?id=ai.lonexa.tallyvend&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3Dtallyvend-vending-machine-contract-template',
    ]);
  });

  it('says it is a sample, not legal advice, and that states differ, above the contract and on the printed sheet', () => {
    assert.match(page.slice(0, page.indexOf('<article')), /This is a sample, not legal advice\.<\/strong>.*The rules differ from state to state/);
    assert.match(contract, /Sample, not legal advice; state rules differ\./);
  });

  it('uses the Google Play name, and gives the installed name once', () => {
    const body = page.slice(page.indexOf('<body')).replace('Once installed, it is called Tallyvend on your phone.', '');
    assert.ok(body.includes('<a href="/tallyvend/">Vending Machine Profit Tracker</a>'));
    assert.ok(!body.includes('Tallyvend'));
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [faqText(q), faqText(a)]);
    assert.equal(shown.length, 5);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });

  it('is linked from the app page, the collection sheet and the profit calculator', () => {
    for (const from of ['', 'collection-sheet/', 'vending-machine-profit-calculator/']) {
      assert.ok(read('tallyvend/' + from + 'index.html').includes('href="/tallyvend/vending-machine-contract-template/"'), from);
    }
  });
});

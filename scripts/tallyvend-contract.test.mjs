/**
 * /tallyvend/vending-machine-contract-template/: the Word file says exactly what
 * the page says, the commission table is what the app's code returns, and the
 * contract offers the app's four commission choices.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { inflateRawSync } from 'node:zlib';

import { DOCX, PDF, contractHtml, figures } from './tallyvend-contract.mjs';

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
    assert.equal(marks.length, 17);
    for (const [, , key, inner] of marks) assert.equal(inner, want[key], key);
    const rest = page.slice(page.indexOf('<body')).replace(/<(\w+)[^>]*\bdata-calc=[^>]*>.*?<\/\1>/g, '');
    assert.deepEqual([...new Set(rest.match(/\$\d[\d.,]*\d/g))].sort(), ['$50', '$9.99']);
  });

  it('says it is not legal advice above the contract and on the printed sheet', () => {
    assert.match(page.slice(0, page.indexOf('<article')), /this isn&rsquo;t legal advice/);
    assert.match(contract, /not legal advice/);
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

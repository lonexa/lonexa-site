/**
 * /thriftworth/goodwill-donation-receipt/: every row in
 * data/goodwill-donation-receipts.json is complete, no link repeats, the page is
 * a full plain list without JavaScript, and the promises around it hold.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const DATA = JSON.parse(read('data/goodwill-donation-receipts.json'));
const page = read('thriftworth/goodwill-donation-receipt/index.html');
const LINK = '/thriftworth/goodwill-donation-receipt/';
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const norm = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/[/#?]+$/, '').toLowerCase();
const section = (id) => page.split(/<section class="gw-state" id="/).slice(1).find((s) => s.startsWith(`${id}"`))?.split('</section>')[0];
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-');

test('every row has a state, name, URL, status and date', () => {
  assert.ok(DATA.goodwills.length > 100);
  for (const g of DATA.goodwills) {
    assert.ok(g.name?.trim(), JSON.stringify(g));
    assert.ok(g.states?.length && g.states.every((s) => DATA.states[s]), g.name);
    assert.equal(new Set(g.states).size, g.states.length, g.name);
    assert.match(new URL(g.url).protocol, /^https?:$/, g.name);
    assert.ok(['digital', 'paper', 'not-stated', 'not-confirmed'].includes(g.status), g.name);
    assert.match(g.checked, /^20\d\d-\d\d-\d\d$/, g.name);
    assert.equal(new Date(g.checked).toISOString().slice(0, 10), g.checked, g.name);
  }
});

test('no name or URL repeats', () => {
  for (const key of [(g) => norm(g.url), (g) => g.name.toLowerCase()]) {
    const seen = new Map();
    for (const g of DATA.goodwills) {
      assert.ok(!seen.has(key(g)), `${g.name} repeats ${seen.get(key(g))}`);
      seen.set(key(g), g.name);
    }
  }
});

test('an unconfirmed row links a homepage and claims nothing', () => {
  for (const g of DATA.goodwills.filter((x) => x.status === 'not-confirmed')) {
    assert.equal(new URL(g.url).pathname, '/', g.name);
    assert.ok(!g.how, g.name);
  }
});

test('without JavaScript every Goodwill is on the page, under each of its states', () => {
  for (const [code, name] of Object.entries(DATA.states)) {
    const rows = DATA.goodwills.filter((g) => g.states.includes(code));
    const html = section(slug(name));
    if (!rows.length) {
      assert.equal(html, undefined, name);
      assert.match(plain(page), new RegExp(`Missing: [^.]*${name}`));
      continue;
    }
    assert.ok(html, name);
    assert.equal(html.match(/<li class="gw">/g).length, rows.length, name);
    for (const g of rows) assert.ok(html.includes(`href="${g.url.replace(/&/g, '&amp;')}"`), `${name}: ${g.name}`);
    assert.ok(page.includes(`<a href="#${slug(name)}">${name}</a>`), name);
    assert.ok(page.includes(`<option value="${slug(name)}">${name}</option>`), name);
  }
  assert.doesNotMatch(page, /<section class="gw-state"[^>]*hidden/);
  assert.match(page, /<form [^>]*id="gw-picker" hidden>/);
});

test('the lost-receipt notes come from listed Goodwills', () => {
  const names = new Set(DATA.goodwills.map((g) => g.name));
  for (const x of DATA.lost) {
    assert.ok(names.has(x.name), x.name);
    assert.ok(['no', 'limited', 'no-copy'].includes(x.kind), x.name);
    assert.ok(page.includes(x.url), x.name);
  }
  assert.match(page, /There may be no replacement/);
});

test('the IRS section opens with the disclaimer and links irs.gov only', () => {
  const irs = page.slice(page.indexOf('id="irs"'), page.indexOf('id="list"'));
  assert.match(plain(irs), /^id="irs">What a receipt should show Not tax advice, and not a government site\./);
  const links = [...irs.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(links).size, 4);
  for (const u of links) assert.match(u, /^https:\/\/www\.irs\.gov\//);
});

test('the blank list is a personal record with the five columns', () => {
  const list = page.slice(page.indexOf('id="blank-list"'), page.indexOf('id="app"'));
  assert.match(list, /Personal record\. Not a receipt from the charity\./);
  assert.deepEqual([...list.matchAll(/<th scope="col">([^<]+)</g)].map((m) => m[1]), ['Date', 'Place', 'Item', 'Condition', 'Value ($)']);
});

test('one Play button, no affiliation, no Goodwill logo, and the pages that link here', () => {
  const play = page.match(/https:\/\/play\.google\.com[^"]+/g);
  assert.equal(play.length, 1);
  assert.match(play[0], /utm_campaign%3Dthriftworth-goodwill-donation-receipt$/);
  assert.match(page, /Lonexa is not affiliated with Goodwill Industries International or any regional Goodwill/);
  assert.doesNotMatch(page, /<img|<svg/);
  for (const p of ['thriftworth/index.html', 'thriftworth/value/index.html', 'thriftworth/itsdeductible-alternative/index.html']) assert.ok(read(p).includes(`href="${LINK}"`), p);
  assert.ok(read('sitemap.xml').includes(`https://lonexa.ai${LINK}`));
});

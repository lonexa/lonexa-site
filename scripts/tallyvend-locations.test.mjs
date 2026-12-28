/**
 * /tallyvend/where-to-put-a-vending-machine/: the worksheet's sums, the number it
 * says matters most, odd input, the made-up example, the sources, and a form that
 * starts empty and sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { FIELDS, biggestGap, cents, dollars, month, readSpot, verdict, whole } from '../assets/tallyvend/locations.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read('tallyvend/where-to-put-a-vending-machine/index.html');
const form = page.slice(page.indexOf('<form'), page.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&[lr]dquo;/g, '"').replace(/&times;/g, '×').replace(/\s+/g, ' ').trim();

const OFFICE = { people: '40', days: '21', share: '10', sale: '2.00', cost: '0.90', commission: '0', visits: '2' };
const LAUNDRY = { people: '90', days: '30', share: '4', sale: '2.00', cost: '0.90', commission: '10', visits: '4' };
const values = (raw, change = {}) => readSpot({ ...raw, ...change }).values;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

describe('the vending spot worksheet', () => {
  it('matches sums worked out by hand', () => {
    // 40 x 21 x 10% = 84 sales; x 2.00 = 168; 84 x 0.90 = 75.60 of product; nothing to the owner.
    const o = month(values(OFFICE));
    for (const [k, n] of Object.entries({ purchases: 84, sales: 168, product: 75.6, commission: 0, perSale: 1.1, left: 92.4, half: 46.2, perVisit: 46.2 })) near(o[k], n);
    // 90 x 30 x 4% = 108 sales; 216; 97.20 of product; 10% of 216 = 21.60; 97.20 left; over 4 visits.
    const l = month(values(LAUNDRY));
    for (const [k, n] of Object.entries({ purchases: 108, sales: 216, product: 97.2, commission: 21.6, perSale: 0.9, left: 97.2, half: 48.6, perVisit: 24.3 })) near(l[k], n);
  });

  it('what is left is sales less product less commission, whatever is typed', () => {
    for (const people of ['1', '37', '1,250']) for (const share of ['.5', '7.25', '100']) for (const sale of ['1.35', '4']) for (const cost of ['0', '1.1', '3.99']) for (const commission of ['0', '12.5', '100']) {
      const m = month(values(OFFICE, { people, share, sale, cost, commission }));
      assert.ok(Math.abs(m.left - (m.sales - m.product - m.commission)) < 1e-6 * Math.max(1, m.sales));
    }
  });

  it('a sale that only breaks even leaves exactly nothing', () => {
    // 1.10 - 0.99 - 10% of 1.10 is not zero in plain floating point.
    const m = month(values(OFFICE, { sale: '1.10', cost: '0.99', commission: '10' }));
    assert.deepEqual([m.perSale, Math.abs(m.left)], [0, 0]);
  });

  it('reads numbers the way people type them, and refuses the rest', () => {
    const v = values(OFFICE, { people: '1,250', share: '5%', sale: '$1.75', cost: '.8', commission: ' 12.5 ', visits: '2.5' });
    assert.deepEqual(v, { people: 1250, days: 21, share: 5, sale: 1.75, cost: 0.8, commission: 12.5, visits: 2.5 });
    const bad = { people: ['x', '-5', '4.5', '1e3', '1,25'], days: ['32', '2.5', '-1'], share: ['101', '5%%', 'ten'], sale: ['1.234', '-2', '.', '$'], cost: ['abc'], commission: ['100.01'], visits: ['32', '1.25', 'weekly'] };
    for (const [name, typed] of Object.entries(bad)) for (const t of typed) {
      const r = readSpot({ ...OFFICE, [name]: t });
      assert.equal(r.values, null, `${name}: ${t}`);
      assert.deepEqual(r.bad.map((b) => b.name), [name], `${name}: ${t}`);
    }
  });

  it('zero is an answer for cost and commission only', () => {
    for (const [name, label, , zeroOk] of FIELDS) {
      const r = readSpot({ ...OFFICE, [name]: '0' });
      assert.equal(r.values !== null, zeroOk, name);
      if (!zeroOk) assert.equal(r.bad[0].text, `${label}: type a number above zero.`);
    }
  });

  it('an unfinished spot gives no result and says what is missing', () => {
    assert.deepEqual([readSpot({}).empty, readSpot({}).values], [true, null]);
    for (const [name, label] of FIELDS) {
      const r = readSpot({ ...OFFICE, [name]: ' ' });
      assert.deepEqual([r.empty, r.missing, r.values], [false, [label], null]);
    }
  });
});

describe('the number that matters most', () => {
  const gap = (a, b) => biggestGap(values(OFFICE, a), values(OFFICE, b));

  it('is the one that differs, when only one does', () => {
    assert.equal(gap({ people: '80' }, {}).key, 'people');
    assert.equal(gap({ share: '12' }, {}).key, 'share');
    assert.equal(gap({ days: '30' }, {}).key, 'days');
    for (const better of [{ sale: '2.50' }, { cost: '0.50' }]) assert.equal(gap(better, {}).key, 'perSale');
    assert.equal(gap({}, { commission: '20' }).key, 'perSale');
  });

  it('is the one whose swap costs the leading spot the most', () => {
    const boxes = { share: ['share'], people: ['people'], days: ['days'], perSale: ['sale', 'cost', 'commission'] };
    const spots = [OFFICE, LAUNDRY, { ...OFFICE, people: '300', share: '2', sale: '3.50', cost: '1.75' }, { ...LAUNDRY, people: '25', share: '20', days: '12', commission: '25' }].map((s) => values(s));
    for (const a of spots) for (const b of spots) {
      if (month(a).left <= month(b).left) continue;
      const g = biggestGap(a, b);
      const after = Object.values(boxes).map((names) => month({ ...a, ...Object.fromEntries(names.map((n) => [n, b[n]])) }).left);
      near(g.swappedLeft, Math.min(...after));
    }
  });

  it('is what each sale leaves when the other spot loses money on every sale', () => {
    const g = gap({}, { people: '5000', cost: '2.50' });
    assert.equal(g.key, 'perSale');
    assert.ok(g.swappedLeft < 0);
  });

  it('a tie has no gap', () => assert.equal(gap({}, {}), null));

  it('always names one, for one spot, two, three, a tie and a loss', () => {
    const spot = (name, change) => ({ name, values: values(OFFICE, change) });
    assert.deepEqual(verdict([]), []);
    const one = verdict([spot('Gym')]).join(' ');
    assert.match(one, /Gym leaves about \$92 a month.*matters most is the share who buy \(10%\).*about \$46 is left/);
    const three = verdict([spot('Low', { people: '10' }), spot('Top', { people: '100' }), spot('Mid', { people: '50' })]).join(' ');
    assert.match(three, /^Top leaves the most: about \$231 a month, against \$116 at Mid\. The number that matters most is people per day: 100 at Top, 50 at Mid\. With Mid’s figure instead, Top would leave about \$116\./);
    assert.match(verdict([spot('A', { share: '12' }), spot('B')]).join(' '), /share who buy: 12% at A, 10% at B.*Both shares are guesses/);
    assert.match(verdict([spot('A'), spot('B')]).join(' '), /A and B leave the same.*matters most is the share who buy/);
    assert.match(verdict([spot('A', { cost: '2.10' })]).join(' '), /A doesn’t leave any money.*matters most is what each sale leaves: −\$0\.10 at A/);
    assert.match(verdict([spot('A', { cost: '2.10' }), spot('B', { cost: '2.00' })]).join(' '), /None of these spots leaves any money.*\$0\.00 at B/);
  });

  it('shows money and counts plainly', () => {
    assert.deepEqual([dollars(1234.5), dollars(-12.4), dollars(-0.2), dollars(0), cents(-0.1), cents(1.1)], ['$1,235', '−$12', '$0', '$0', '−$0.10', '$1.10']);
    assert.deepEqual([whole(0.4), whole(84), whole(1250)], ['under 1', '84', '1,250']);
  });
});

describe('/tallyvend/where-to-put-a-vending-machine/', () => {
  it('every figure in the made-up example is what the worksheet gives', () => {
    const shown = { office: values(OFFICE), laundry: values(LAUNDRY) };
    const show = { share: (n) => `${n}%`, commission: (n) => `${n}%`, sale: cents, cost: cents, sales: dollars, left: dollars, perVisit: dollars };
    const marks = [...page.matchAll(/data-calc="(\w+)\.(\w+)">([^<]*)</g)];
    assert.equal(marks.length, page.match(/data-calc=/g).length);
    for (const [, spot, key, text] of marks) {
      const g = biggestGap(shown.laundry, shown.office);
      const v = shown[spot];
      const want = spot === 'swap' ? dollars(g.swappedLeft) : (show[key] ?? whole)(v[key] !== undefined && key !== 'sales' ? v[key] : month(v)[key]);
      assert.equal(text, want, `${spot}.${key}`);
      assert.equal(g.key, 'people');
    }
    assert.match(page, /<h3>An example, with made-up numbers<\/h3>/);
  });

  it('three spots, every box empty, each with its own label', () => {
    const inputs = [...form.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
    assert.equal(inputs.length, 3 * (FIELDS.length + 1));
    assert.equal(new Set(inputs.map((i) => i.match(/aria-label="([^"]+)"/)[1])).size, inputs.length);
    for (const i of inputs) assert.doesNotMatch(i, /\svalue=/);
    for (const i of inputs.filter((x) => !x.includes('data-field="name"'))) assert.doesNotMatch(i, /placeholder=/);
    for (const s of ['a', 'b', 'c']) {
      for (const [name] of FIELDS) assert.ok(form.includes(`data-spot="${s}" data-field="${name}"`), `${s} ${name}`);
      for (const out of ['purchases', 'sales', 'left', 'perVisit', 'half']) assert.ok(form.includes(`data-spot="${s}" data-out="${out}"></td>`), `${s} ${out}`);
    }
    const text = plain(page);
    for (const s of ['Every number here is your own estimate.', 'Your own estimates, not a forecast.', "They aren't sales data.", "this page isn't legal, tax or insurance advice"]) assert.ok(text.includes(s), s);
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(form, /\s(action|method|name)=|type="submit"/);
    assert.doesNotMatch(read('assets/tallyvend/locations.js') + page, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image|location\.(hash|search)/);
  });

  it('every outside link is in the sources list, and nothing comes from a forum', () => {
    const [body, sources] = page.slice(page.indexOf('<h1>')).split('<h2 id="sources">');
    const links = (s) => [...s.matchAll(/href="(https:\/\/[^"#]+)/g)].map((m) => m[1]).filter((u) => !u.startsWith('https://play.google.com/'));
    for (const url of links(body)) assert.ok(links(sources).includes(url), url);
    assert.ok(links(sources).some((u) => u.startsWith('https://www.fna.usda.gov/')) && links(sources).some((u) => u.includes('section-210.11')));
    assert.doesNotMatch(page, /reddit|r\/vending/i);
  });

  it('the questions match the structured data, the price is right, and the app has its Play name', () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const section = page.slice(page.indexOf('<section id="faq">'), page.indexOf('<h2 id="sources">'));
    const onPage = [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
    assert.ok(onPage.length >= 3);
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
    assert.deepEqual([...new Set([...page.matchAll(/US\$([\d.]+)/g)].map((m) => m[1]))], ['9.99']);
    const installed = 'Once installed, it is called Tallyvend on your phone.';
    assert.equal(page.split(installed).length, 2);
    assert.ok(!page.replace(installed, '').includes('Tallyvend'));
  });

  it('is linked from the app page and the collection sheet, and its Play link has its own campaign', () => {
    for (const f of ['tallyvend/index.html', 'tallyvend/collection-sheet/index.html']) assert.ok(read(f).includes('href="/tallyvend/where-to-put-a-vending-machine/"'), f);
    assert.deepEqual([...page.matchAll(/utm_campaign%3D([\w-]+)/g)].map((m) => m[1]), ['tallyvend-locations']);
  });
});

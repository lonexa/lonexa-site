/** /vest-ledger/form-3922/: the tool feeds the form's boxes to the app's code, and the page shows what that code returns. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { correctBasis } from '../assets/vest-ledger/basis.js';
import { longDate } from '../assets/vest-ledger/domain/dates.js';
import { EXAMPLE, fromForm3922 } from '../assets/vest-ledger/form-3922.js';

const DIR = 'vest-ledger/form-3922/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const script = read('assets/vest-ledger/form-3922.js');
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (c) => `${c < 0 ? '-' : ''}$${(Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
const LATE = { ...EXAMPLE, saleDate: '2027-01-03' };

describe('the worked example', () => {
  it('matches a sum done by hand', () => {
    const { result } = fromForm3922(EXAMPLE);
    // 60 x $34 paid; 60 x ($50 - $34) pay; 60 x $55 sold.
    assert.deepEqual(
      [result.kind, result.term, result.brokerBasisCents, result.ordinaryCents, result.correctBasisCents, result.proceedsCents, result.gainCents],
      ['disqualifying', 'long', 204000, 96000, 300000, 330000, 30000]);
    const late = fromForm3922(LATE).result;
    assert.deepEqual([late.kind, late.ordinaryCents, late.correctBasisCents, late.gainCents], ['qualifying', 36000, 240000, 90000]);
    assert.equal(fromForm3922({ ...LATE, saleDate: '2027-01-02' }).result.kind, 'disqualifying');
  });
  it('every amount on the page is what the code returns', () => {
    const runs = { early: fromForm3922(EXAMPLE), late: fromForm3922(LATE) };
    const marks = [...page.matchAll(/data-calc="(\w+)\.(\w+)">([^<]*)</g)];
    assert.equal(marks.length, 17);
    for (const [, run, key, shown] of marks) {
      const { result, qualifiesOn } = runs[run];
      const want = key === 'qualifiesOn' ? longDate(qualifiesOn)
        : usd(key === 'uncorrectedGain' ? result.proceedsCents - result.brokerBasisCents : result[key]);
      assert.equal(shown, want, `${run}.${key}`);
    }
    assert.ok(text(page).includes('Example, with made-up numbers'));
  });
  it('is described with the numbers the tool fills in', () => {
    const story = text(page.split('id="example"')[1].split('<ol>')[0]);
    for (const s of ['January 2, 2025 at $40.00', 'June 30, 2025 at $50.00', 'paid $34.00 a share for 60 shares', 'box 8 is $34.00', 'September 15, 2026 at $55.00']) assert.ok(story.includes(s), s);
  });
});

describe('the tool', () => {
  it('gives the calculator page’s answer for the same lot', () => {
    for (const saleDate of ['2026-09-15', '2027-01-03']) {
      for (const salePrice of ['55', '36', '20']) {
        const { result } = correctBasis({ kind: 'espp', offeringDate: EXAMPLE.box1, offeringFmv: '40', purchaseDate: EXAMPLE.box2, purchaseFmv: '50', paid: '34', discount: '15', shares: '60', saleDate, salePrice });
        assert.deepEqual(fromForm3922({ ...EXAMPLE, saleDate, salePrice }).result, result);
      }
    }
  });
  it('Publication 525 examples 10 and 11: $200 and $300 of wages, to the cent', () => {
    const willow = { box1: '2023-01-10', box2: '2024-07-10', box3: '22', box4: '23', box5: '20', box6: '100', box8: '', salePrice: '30' };
    const late = fromForm3922({ ...willow, saleDate: '2025-09-10' });
    assert.deepEqual([late.result.kind, late.result.ordinaryCents, late.result.gainCents, late.box8Assumed], ['qualifying', 20000, 80000, true]);
    const early = fromForm3922({ ...willow, saleDate: '2025-01-10' }).result;
    assert.deepEqual([early.kind, early.ordinaryCents, early.gainCents], ['disqualifying', 30000, 70000]);
  });
  it('uses box 8, not box 5, for the discount on the grant date', () => {
    const fell = { ...LATE, box4: '36', box5: '30.60' };
    assert.equal(fromForm3922(fell).result.ordinaryCents, 36000);
    assert.match(fromForm3922({ ...fell, box8: '' }).errors[0], /box 8 should have a number/);
    assert.equal(fromForm3922({ ...LATE, box8: '40' }).result.ordinaryCents, 0);
  });
  it('counts only the shares sold, and all of box 6 when that is empty', () => {
    const some = fromForm3922({ ...EXAMPLE, sold: '10.5' });
    assert.equal(some.result.correctBasisCents, 52500);
    assert.ok(!some.sharesAssumed && fromForm3922(EXAMPLE).sharesAssumed);
  });
  it('names empty boxes and refuses what the engine doesn’t cover', () => {
    assert.equal(fromForm3922({}).missing.length, 8);
    for (const k of ['box1', 'box2', 'box3', 'box4', 'box5', 'box6', 'saleDate', 'salePrice']) assert.equal(fromForm3922({ ...EXAMPLE, [k]: ' ' }).missing?.length, 1, k);
    for (const bad of [{ box5: '30', box8: '30' }, { box8: '33' }, { box8: '41' }, { box8: '0' }, { box5: '41', box8: '' }, { sold: '61' }, { box2: '2025-01-01' }, { saleDate: '2025-06-29' }, { saleDate: '2026-02-30' }, { box6: '0' }, { salePrice: 'ten' }, { box3: '1.23456' }]) {
      const r = fromForm3922({ ...EXAMPLE, ...bad });
      assert.ok(r.errors?.length === 1 && !r.result, JSON.stringify(bad));
    }
    // A 15% price rounded down to the cent is still a 15% plan.
    assert.ok(fromForm3922({ ...EXAMPLE, box3: '100.37', box4: '120', box5: '85.31', box8: '85.31', salePrice: '130' }).result);
  });
  it('sends and stores nothing', () => {
    assert.doesNotMatch(script, /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|cookie|location/);
    assert.doesNotMatch(page, /<form[^>]*\b(action|method)=/);
  });
});

describe('the page', () => {
  it('opens with the disclaimer', () => {
    assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
    const note = text(page.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)[0]);
    for (const s of ['General information, not tax advice.', 'not affiliated with', 'Internal Revenue Service']) assert.ok(note.includes(s), s);
  });
  it('explains all eight boxes', () => {
    const table = page.split('<table class="boxes">')[1].split('</table>')[0];
    for (let n = 1; n <= 8; n++) assert.ok(table.includes(`<th scope="row">Box ${n}</th>`), `box ${n}`);
  });
  it('links each source in full, and lists it under Sources', () => {
    const sources = page.slice(page.indexOf('<section id="sources">'));
    for (const u of ['pub/irs-pdf/f3922.pdf', 'instructions/i3921', 'publications/p525', 'instructions/i8949', 'pub/irs-prior/f1099b--2026.pdf', 'pub/irs-prior/i1099b--2026.pdf']) assert.ok(sources.includes(`<a href="https://www.irs.gov/${u}">`), u);
    const links = [...page.matchAll(/<a href="(https:\/\/www\.irs\.gov\/[^"]+)">([^<]*)<\/a>/g)];
    assert.ok(links.length >= 15);
    for (const [, href, shown] of links) {
      assert.equal(shown, href);
      assert.ok(sources.includes(`<a href="${href}">`), href);
    }
  });
  it('mentions Form 3921 only to say it is a different form', () => {
    const faq = text(page.split('<section id="faq">')[1].split('</section>')[0]);
    assert.ok(faq.includes('Form 3921 is a different form, for incentive stock options.'));
  });
  it('questions match their markup', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
  it('has the tagged Play link, is in the sitemap, and is linked from the app and calculator pages', () => {
    assert.ok(page.includes('utm_campaign%3Dvest-ledger-form-3922"'));
    assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
    for (const f of ['vest-ledger/index.html', 'vest-ledger/espp-rsu-cost-basis-calculator/index.html']) assert.ok(read(f).includes(`href="/${DIR}"`), f);
  });
});

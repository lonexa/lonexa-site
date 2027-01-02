/** /trainee-hours/monthly-fieldwork-verification-form/: the example against the app's rules, the signing dates, the disclaimer, the sources and the questions. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { meetsSupervision } from './trainee-hours/engine.ts';
import { RULES, SOURCES } from './trainee-hours/rules.ts';

const DIR = 'trainee-hours/monthly-fieldwork-verification-form/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const IND = 70 * 60 + 30, SUP = 6 * 60 + 15, OBS = 90, TOTAL = IND + SUP;

/** The BACB's short link to the 2022 individual monthly form is a 404 (2027-01-02): pages link the PDF's own address instead. */
const MOVED = {
  'https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2022':
    'https://www.bacb.com/wp-content/uploads/2022/01/BACB-Monthly-Fieldwork-Verification-Form-Individual_240201-a.pdf',
};

it('the example is the same month on both forms', () => {
  const hm = (m) => `${Math.floor(m / 60)} hh ${m % 60} mm`;
  const dec = (m) => (m / 60).toFixed(2);
  /** The higher type the month's percentage and observation reach, under one rule set. */
  const concentrated = (set) => {
    const r = RULES[set].concentrated;
    return meetsSupervision(SUP, TOTAL, r.supervisionPermille) && OBS >= (r.minObservationMinutes ?? 0);
  };
  const want = {
    'dec.ind': dec(IND), 'dec.sup': dec(SUP), 'dec.total': dec(TOTAL), 'hm.ind': hm(IND), 'hm.sup': hm(SUP), 'hm.obs': hm(OBS), 'hm.total': hm(TOTAL),
    pct: `${((SUP / TOTAL) * 100).toFixed(2)}%`,
    'type.2022': concentrated('2022') ? 'Concentrated' : 'Supervised', 'type.2027': concentrated('2027') ? 'Can count as concentrated' : 'Supervised',
  };
  const marks = [...page.matchAll(/data-calc="([\w.]+)">([^<]*)</g)];
  assert.equal(marks.length, 11);
  for (const [, key, shown] of marks) assert.equal(shown, want[key], key);
  for (const set of ['2022', '2027']) {
    const r = RULES[set].supervised;
    assert.ok(meetsSupervision(SUP, TOTAL, r.supervisionPermille) && OBS >= (r.minObservationMinutes ?? 0) && TOTAL >= r.monthMinMinutes && TOTAL <= r.monthMaxMinutes, set);
  }
  const c = RULES['2027'].concentrated;
  assert.ok(page.includes(`needs ${RULES['2022'].concentrated.supervisionPermille / 10}% supervision under the 2022 rules, but ${c.supervisionPermille / 10}% and ${c.minObservationMinutes} minutes`));
});

it('every signing date is the last day of the next month', () => {
  const rows = [...page.split('id="due"')[1].matchAll(/<tr><td>(\w+ \d{4})<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(rows.length, 6);
  for (const [, month, due] of rows) {
    const d = new Date(`1 ${month} UTC`);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0));
    assert.equal(due, last.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }), month);
  }
});

it('opens with the disclaimer, and every BACB link outside the form table is a listed source', () => {
  const main = read('trainee-hours/index.html');
  const note = (h) => text(h.match(/<aside class="gov-disclaimer"[\s\S]*?<\/aside>/)[0]);
  assert.equal(note(page), note(main));
  assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
  const sources = page.slice(page.indexOf('<section id="sources">'));
  for (const [, href] of page.matchAll(/href="(https:\/\/www\.bacb\.com\/[^"]+)"/g)) assert.ok(/Final-Fieldwork/.test(href) || sources.includes(`href="${href}"`), href);
  for (const k of ['handbook', 'req2027', 'transition', 'mfvf2022', 'mfvf2027', 'documentingFaq']) assert.ok(sources.includes(`href="${MOVED[SOURCES[k]] ?? SOURCES[k]}"`), k);
});

it('questions match their markup; the page is in the sitemap and linked from its sister pages', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  assert.ok(shown.length >= 5);
  assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  for (const f of ['', 'bacb-2027-fieldwork-rules/', 'fieldwork-log/', 'supervision-percentage-calculator/']) assert.ok(read(`trainee-hours/${f}index.html`).includes(`href="/${DIR}"`), f);
});

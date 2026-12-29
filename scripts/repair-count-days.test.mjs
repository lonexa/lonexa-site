/** /repair-count/dealership-has-had-my-car-for-a-month/: the counter runs the app's code, and the page's numbers are the app's. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { countDays } from '../assets/repair-count/days.js';
import { STATES, UNREAD, ruleFor } from './repair-count/states.ts';
import { FILES, PAGE, browserFile, daysText, withTable } from './repair-count-days.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read(PAGE);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const count = (state, in1, out1, today, more = {}) => countDays({ state, in1, out1, ...more }, today);

describe('the code', () => {
  for (const f of FILES) {
    it(`${f}.ts is the app's, and its browser file is made from it`, (t) => {
      assert.equal(read(`assets/repair-count/domain/${f}.js`), browserFile(f));
      let app;
      try {
        app = execFileSync('git', ['-C', fileURLToPath(new URL('../lonexa-repair-count', ROOT)), 'show', `origin/main:src/domain/${f}.ts`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      } catch { return t.skip('lonexa-repair-count is not next to this repository'); }
      assert.equal(read(`scripts/repair-count/${f}.ts`), app);
    });
  }
  it('sends and stores nothing', () => {
    assert.doesNotMatch(read('assets/repair-count/days.js'), /fetch\(|XMLHttp|sendBeacon|localStorage|sessionStorage|cookie/);
    assert.doesNotMatch(page, /<form[^>]*\saction=/);
  });
});

describe('the counter, against days counted by hand', () => {
  it('counts both ends in calendar days, and stops at the limit', () => {
    const r = count('NY', '2027-03-01', '', '2027-03-29');
    assert.deepEqual([r.status.days, r.status.daysLimit, r.status.daysReached, r.reachesOn], [29, 30, false, '2027-03-30']);
    assert.equal(count('NY', '2027-03-01', '2027-03-30', '2027-04-10').status.daysReached, true);
  });
  it('leaves out weekends and holidays where the state counts business days', () => {
    // Mon Jan 11 to Fri Jan 22, 2027: ten weekdays, less Martin Luther King Jr. Day.
    assert.equal(count('IL', '2027-01-11', '2027-01-22', '2027-02-01').status.days, 9);
    // Indiana adds the one Saturday.
    assert.equal(count('IN', '2027-01-11', '2027-01-22', '2027-02-01').status.days, 10);
  });
  it('adds visits up, and counts a shared day once', () => {
    assert.equal(count('OH', '2027-02-01', '2027-02-05', '2027-03-01', { in2: '2027-02-05', out2: '2027-02-08' }).status.days, 8);
  });
  it('leaves out the pick-up day in New Hampshire and Vermont', () => {
    assert.equal(count('VT', '2027-02-01', '2027-02-05', '2027-03-01').status.days, 4);
  });
  it('leaves out days past the time limit once it knows the delivery date', () => {
    const f = ['2027-02-01', '2027-02-10', '2027-03-01'];
    assert.equal(count('KY', ...f, { bought: '2026-02-05' }).status.days, 5);
    assert.equal(count('KY', ...f).status.days, 10);
  });
  it('gives no number for a state whose page was not read', () => {
    for (const u of UNREAD) assert.equal(count(u.code, '2027-02-01', '', '2027-02-10').status.daysLimit, null);
  });
  it('explains what is missing or wrong', () => {
    assert.deepEqual(countDays({}, '2027-02-01').missing, ['your state', 'a drop-off date']);
    for (const f of [{ in1: '2027-02-05', out1: '2027-02-01' }, { out1: '2027-02-01' }, { in1: '2027-05-01' }, { in1: '2027-01-01', in2: '2027-01-09' }, { in1: '2027-01-01', bought: '2027-01-02' }]) {
      assert.equal(countDays({ state: 'KY', ...f }, '2027-03-01').errors.length, 1, JSON.stringify(f));
    }
  });
});

describe('the page', () => {
  it('shows the table the app\'s data makes, with every official page', () => {
    assert.equal(withTable(page), page);
    for (const s of STATES) assert.ok(page.includes(`href="${s.url.replace(/&/g, '&amp;')}"`), s.code);
  });
  it('states the counts the data gives', () => {
    const fact = (k) => Number(page.match(new RegExp(`data-fact="${k}">(\\d+)<`))[1]);
    assert.equal(STATES.length, 47);
    assert.equal(fact('calendar30'), STATES.filter((s) => s.dayKind === 'calendar' && [30, 31].includes(s.days)).length);
    assert.equal(fact('business'), STATES.filter((s) => s.dayKind !== 'calendar').length);
    assert.equal(daysText(ruleFor('LA')), '45 days');
    assert.equal(daysText(ruleFor('NE')), '40 days');
    assert.deepEqual(STATES.filter((s) => s.daysPerDefect).map((s) => s.name), ['Kentucky', 'Mississippi', 'Missouri']);
    for (const [c, words] of [['FL', '15 days'], ['IA', '20 days'], ['MI', '25 days']]) assert.ok(ruleFor(c).notice.includes(words), c);
  });
  it('three weeks and two months come out as the answers say', () => {
    const reached = (from, to) => STATES.filter((s) => count(s.code, from, to, to).status.daysReached).map((s) => s.name);
    assert.deepEqual(reached('2027-02-22', '2027-03-14'), ['Maine', 'Massachusetts', 'Mississippi']);
    assert.equal(reached('2026-11-01', '2026-12-31').length, STATES.length); // the holiday-heaviest two months
  });
  it('leads with the disclaimer in the store listing\'s words', () => {
    const top = text(page.slice(page.indexOf('<body'), page.indexOf('<h1')));
    const app = text(read('repair-count/index.html'));
    const said = top.match(/Disclaimer: (.*?not legal advice\.)/)[1];
    assert.ok(app.includes(`Disclaimer: ${said}`));
  });
  it('the questions shown are the ones in the structured data', () => {
    const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('id="faq"')[1].matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
    assert.deepEqual(shown, faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });
  it('gives the price in the structured data of the app page', () => {
    assert.ok(read('repair-count/index.html').includes('"price": "6.99"'));
    assert.deepEqual(page.match(/US\$\d+\.\d\d/g), ['US$6.99']);
  });
});

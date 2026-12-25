/**
 * /trainee-hours/supervision-percentage-calculator/: the sums at each limit,
 * odd input, every figure on the page against the app's rules, and a form that
 * sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { calculate, check, readTime, supervisedNeeded } from '../assets/trainee-hours/supervision-calculator.js';
import { hm, meetsSupervision } from './trainee-hours/engine.ts';
import { RULES } from './trainee-hours/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('trainee-hours/supervision-percentage-calculator/index.html');
const script = read('assets/trainee-hours/supervision-calculator.js');
const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&divide;/g, '÷').replace(/\s+/g, ' ').trim();
const run = (type, ind, sup, grp = ['', '']) => calculate({ type, independent: ind, supervised: sup, group: grp });
const met = (r, set) => r.sets[set].map(([ok]) => ok);

it('reads hours, decimals and minutes, and refuses the rest', () => {
  for (const [h, m, want] of [['', '', 0], ['82', '30', 4950], ['82.5', '', 4950], ['.5', '', 30], ['0', '45', 45], [' 7 ', '05', 425], ['7.', '', 420]]) assert.equal(readTime(h, m), want, `${h}|${m}`);
  for (const [h, m] of [['-1', ''], ['1,5', ''], ['8:30', ''], ['ten', ''], ['1e3', ''], ['.', ''], ['1', '60'], ['1', '-5'], ['1', '2.5']]) assert.equal(readTime(h, m), null, `${h}|${m}`);
});

it('gives the share and both results', () => {
  const r = run('supervised', ['95', ''], ['5', '']);
  assert.deepEqual([r.share, r.total, met(r, '2022'), met(r, '2027')], ['5%', 6000, [true, true, null], [true, true, null]]);
  const c = run('concentrated', ['92', '30'], ['7', '30']);
  assert.deepEqual([c.share, met(c, '2022')[0], met(c, '2027')[0]], ['7.5%', false, true]);
});

it('one minute decides it at every limit, and a miss is never rounded up', () => {
  for (const set of ['2022', '2027']) for (const type of ['supervised', 'concentrated']) {
    const r = RULES[set][type];
    const at = (total, supervised, group = 0) => check({ total, supervised, group }, set, type).map(([ok]) => ok);
    const need = supervisedNeeded(6000, r.supervisionPermille);
    assert.deepEqual([at(6000, need)[0], at(6000, need - 1)[0]], [true, false]);
    assert.deepEqual([r.monthMinMinutes - 1, r.monthMinMinutes, r.monthMaxMinutes, r.monthMaxMinutes + 1].map((t) => at(t, t)[1]), [false, true, true, false]);
    assert.deepEqual([at(6000, 1000, 500)[2], at(6000, 1000, 501)[2]], [true, false]);
  }
  assert.equal(run('supervised', ['95', '1'], ['4', '59']).share, '4.9%');
});

it('both ways to close a gap reach the minimum, and one minute less does not', () => {
  for (const set of ['2022', '2027']) for (const type of ['supervised', 'concentrated']) {
    const p = RULES[set][type].supervisionPermille;
    for (const total of [1200, 3337, 6000, 7001]) for (const sup of [0, 17, 59]) {
      const words = check({ total, supervised: sup, group: 0 }, set, type)[0][1];
      const [, more, swap] = words.match(/To reach it: (.*) more supervised time, or (.*) of the independent/);
      const mins = (s) => [...s.matchAll(/(\d+) (h|min)/g)].reduce((n, [, v, u]) => n + v * (u === 'h' ? 60 : 1), 0);
      const x = mins(more);
      const y = mins(swap);
      assert.deepEqual([meetsSupervision(sup + x, total + x, p), meetsSupervision(sup + x - 1, total + x - 1, p)], [true, false]);
      assert.deepEqual([meetsSupervision(sup + y, total, p), meetsSupervision(sup + y - 1, total, p)], [true, false]);
    }
  }
});

it('never suggests adding time past the monthly limit', () => {
  const words = (set) => check({ total: 7800, supervised: 0, group: 0 }, set, 'supervised')[0][1];
  assert.doesNotMatch(words('2022'), /more supervised time/);
  assert.match(words('2022'), /To reach it: 6 h 30 min of the independent time/);
  assert.match(words('2027'), /more supervised time, or/);
});

it('says what is wrong with odd input', () => {
  assert.match(run('supervised', ['', ''], ['', '']).problem, /Enter the month/);
  assert.match(run('supervised', ['abc', ''], ['5', '']).problem, /numbers only/);
  assert.match(run('supervised', ['700', ''], ['45', '']).problem, /more hours than a month/);
  assert.match(run('supervised', ['50', ''], ['2', ''], ['2', '1']).problem, /Group time is part/);
  assert.equal(run('supervised', ['', ''], ['20', '']).share, '100%');
  assert.equal(run('supervised', ['20', ''], ['', '']).share, '0%');
});

it('names what it does not check, from the rules', () => {
  const last = (set, type) => check({ total: 6000, supervised: 600, group: 0 }, set, type).at(-1);
  assert.deepEqual(last('2022', 'supervised'), [null, 'Not checked here: at least 4 supervisor contacts and 1 observation with a client.']);
  assert.deepEqual(last('2022', 'concentrated'), [null, 'Not checked here: at least 6 supervisor contacts and 1 observation with a client.']);
  assert.deepEqual(last('2027', 'concentrated'), [null, 'Not checked here: at least 90 minutes of observation with a client.']);
});

it('every figure on the page is the app\'s', () => {
  const same = (values) => { assert.equal(new Set(values).size, 1); return values[0]; };
  const all = Object.values(RULES).flatMap((s) => Object.values(s));
  const want = (key) => {
    if (key === 'any.group') return `${same(all.map((r) => r.groupMaxPermille)) / 10}%`;
    if (key === 'any.supervised.share') return `${same(['2022', '2027'].map((s) => RULES[s].supervised.supervisionPermille)) / 10}%`;
    const [set, type, what] = key.split('.');
    const r = RULES[set][type];
    if (what === 'hours') return `${same(Object.values(RULES[set]).map((x) => `${x.monthMinMinutes / 60}–${x.monthMaxMinutes / 60}`))}`;
    return { share: `${r.supervisionPermille / 10}%`, contacts: String(r.minContacts), observation: String(r.minObservationMinutes ?? r.minObservations) }[what];
  };
  const marks = [...html.matchAll(/data-rule="([^"]+)">([^<]+)</g)];
  assert.equal(marks.length, 11);
  for (const [, key, shown] of marks) assert.equal(plain(shown), want(key), key);
  const cells = [...html.matchAll(/data-need="(\w+(?:\.concentrated)?)\.(\d+)">([^<]+)</g)];
  assert.equal(cells.length, 23);
  for (const [, key, hours, shown] of cells) {
    const r = key === 'supervised' ? RULES['2027'].supervised : RULES[key.split('.')[0]].concentrated;
    assert.ok(hours * 60 >= r.monthMinMinutes && hours * 60 <= r.monthMaxMinutes, `${key} ${hours}`);
    assert.equal(plain(shown), hm(supervisedNeeded(hours * 60, r.supervisionPermille)), `${key} ${hours}`);
  }
});

it('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\b(action|method|name)=|type="submit"/);
  assert.doesNotMatch(script + html, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
});

it('the disclaimer comes before the form, the questions match, and three pages link here', () => {
  assert.ok(html.indexOf('class="gov-disclaimer"') < html.indexOf('<form'));
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const section = html.slice(html.indexOf('<section id="faq">'), html.indexOf('</section>'));
  const onPage = [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.equal(onPage.length, 4);
  assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
  assert.equal(html.match(/href="https:\/\/play\.google\.com/g).length, 1);
  for (const p of ['index.html', 'bacb-2027-fieldwork-rules/index.html', 'fieldwork-log/index.html']) assert.ok(read(`trainee-hours/${p}`).includes('href="/trainee-hours/supervision-percentage-calculator/"'), p);
});

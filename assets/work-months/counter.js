/**
 * /work-months/trial-work-month-counter/: which months count as trial work
 * months and how many fall in the last 60. The rules and the count are the
 * Work Months app's own buildTimeline(). Nothing typed is sent or stored.
 */
import { buildTimeline, fromIndex, localToday, monthIndex, monthLabel, monthOf, money, parseMoney, yearOf } from './domain/engine.js';
import { RULE_YEARS, RULES, TWP_MONTHS, TWP_WINDOW_MONTHS } from './domain/rules.js';
import { checks, el, live, para } from '../dom.js';

const PROFILE = { programs: 'ssdi', blind: false, benefitStart: null, student: false, otherUnearnedCents: 0 };

/**
 * lines: [{ month: 'YYYY-MM', pay, hours }] as typed. Blank lines are skipped.
 * `today` is this month. Returns { problem } or the count.
 */
export function count(lines, today) {
  const paychecks = [];
  for (const [i, l] of lines.entries()) {
    const pay = String(l.pay ?? '').trim();
    const hours = String(l.hours ?? '').trim();
    if (!pay && !hours) continue;
    const grossCents = pay ? parseMoney(pay) : 0;
    if (grossCents === null) return { problem: `${monthLabel(l.month)}: type the pay as a plain number, like 1300.` };
    if (hours && !/^\d+(\.\d+)?$/.test(hours)) return { problem: `${monthLabel(l.month)}: type the hours as a plain number, like 85.` };
    if (yearOf(l.month) < RULE_YEARS[0] || yearOf(l.month) > RULE_YEARS.at(-1)) return { problem: `This counter has amounts for ${RULE_YEARS[0]} to ${RULE_YEARS.at(-1)} only.` };
    paychecks.push({ id: String(i), paidOn: `${l.month}-01`, earnedMonth: l.month, employer: '', grossCents, selfEmployedHours: hours ? Number(hours) : null });
  }
  if (!paychecks.length) return { problem: 'Type what you earned in a month to start the count.' };
  const through = paychecks.reduce((m, p) => (p.earnedMonth > m ? p.earnedMonth : m), today);
  const t = buildTimeline({ paychecks, deductions: [], overrides: [], profile: PROFILE, through });
  const typed = [...new Set(paychecks.map((p) => p.earnedMonth))].sort();
  return {
    through,
    used: t.twpUsed,
    left: TWP_MONTHS - t.twpUsed,
    end: t.twpEnd,
    dropOut: t.nextDropOut,
    months: typed.map((m) => {
      const v = t.byMonth.get(m);
      const limit = money(RULES[yearOf(m)].twpCents);
      if (t.twpEnd && m > t.twpEnd) return { month: m, counts: null, text: `${monthLabel(m)}: after the ninth month, so the trial work test no longer applies.` };
      const why = v.twpBy === 'hours' ? 'more than 80 self-employed hours' : `${money(v.grossCents)} is ${v.twpCounted ? 'over' : 'not over'} ${limit}`;
      return { month: m, counts: v.twpCounted, text: `${monthLabel(m)}: ${why}.${v.twpCounted ? ` Number ${v.twpNumber}.` : ''}` };
    }),
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('twp-form');
  const out = document.getElementById('twp-out');
  const list = document.getElementById('twp-lines');
  const today = monthOf(localToday());
  const first = `${RULE_YEARS[0]}-01`;
  const newest = [today, `${RULE_YEARS.at(-1)}-12`].sort()[0];
  let next = monthIndex(newest);

  const box = (cls, label, max) => Object.assign(el('input', '', cls), { type: 'text', inputMode: 'decimal', maxLength: max, ariaLabel: label });
  const addLines = (n) => {
    for (; n > 0 && next >= monthIndex(first); n -= 1, next -= 1) {
      const month = fromIndex(next);
      const line = el('div', '', 'twp-line');
      line.dataset.month = month;
      line.append(el('span', monthLabel(month)), box('pay', `Earned in ${monthLabel(month)}, in dollars`, 10), box('hours', `Self-employed hours in ${monthLabel(month)}`, 5));
      list.append(line);
    }
    more.hidden = next < monthIndex(first);
  };
  const more = document.getElementById('twp-more');
  more.addEventListener('click', () => addLines(12));
  addLines(6);

  live(form, () => {
    const r = count([...list.children].map((l) => ({ month: l.dataset.month, pay: l.querySelector('.pay').value, hours: l.querySelector('.hours').value })), today);
    if (r.problem) return out.replaceChildren(el('p', r.problem));
    out.replaceChildren(
      r.end
        ? para([['b', `All ${TWP_MONTHS} trial work months used.`], ` By these numbers the ninth was ${monthLabel(r.end)}.`], 'calc-answer')
        : para([['b', `${r.used} of ${TWP_MONTHS} trial work months used`], ` in the ${TWP_WINDOW_MONTHS} months ending ${monthLabel(r.through)}. ${r.left} left.`], 'calc-answer'),
      checksWithYesNo(r.months),
    );
    if (r.dropOut) out.append(el('p', `${monthLabel(r.dropOut.month)} is the oldest one counted. It drops off the count in ${monthLabel(r.dropOut.freeFrom)}.`, 'calc-note'));
    if (r.end) out.append(el('p', 'The next month starts a 36-month period with a different, higher limit. Talk to a benefits counselor before you change your hours.', 'calc-note'));
    out.append(el('p', 'Estimate only. Social Security decides which months count, and months before you were entitled to SSDI don’t.', 'calc-note'));
  });
}

function checksWithYesNo(months) {
  const ul = checks([]);
  for (const m of months) {
    const li = el('li', '', m.counts === null ? 'calc-note' : '');
    if (m.counts !== null) li.append(el('strong', m.counts ? 'Counts. ' : 'Doesn’t count. '));
    li.append(m.text);
    ul.append(li);
  }
  return ul;
}

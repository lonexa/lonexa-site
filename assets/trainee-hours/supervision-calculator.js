/**
 * /trainee-hours/supervision-percentage-calculator/: a month's supervised share
 * against the 2022 and 2027 requirements. Every limit is the Trainee Hours
 * app's own (domain/rules.js). Nothing typed is sent or stored.
 */
import { extraSupervisedNeeded, hm, meetsSupervision, pct } from './domain/engine.js';
import { RULES } from './domain/rules.js';

const LONGEST_MONTH = 31 * 24 * 60;

/** An hours box and a minutes box -> whole minutes. Both blank is 0; anything unreadable is null. */
export function readTime(hours, minutes) {
  const h = String(hours ?? '').trim();
  const m = String(minutes ?? '').trim();
  if (h && !/^(\d+\.?\d*|\.\d+)$/.test(h)) return null;
  if (m && !/^[0-5]?\d$/.test(m)) return null;
  return Math.round(Number(h || 0) * 60) + Number(m || 0);
}

/** Fewest supervised minutes that reach the share when the month's total stays the same. */
export const supervisedNeeded = (total, permille) => Math.ceil((permille * total) / 1000);

/** The month against one set of requirements: [met, words]. met is null for what isn't checked. */
export function check({ total, supervised, group }, ruleSet, type) {
  const r = RULES[ruleSet][type];
  const need = `${r.supervisionPermille / 10}%`;
  const lines = [];

  if (meetsSupervision(supervised, total, r.supervisionPermille)) {
    lines.push([true, `${pct(supervised, total)} supervised. At least ${need} is needed.`]);
  } else {
    const extra = extraSupervisedNeeded(supervised, total, r.supervisionPermille);
    const swap = `${hm(supervisedNeeded(total, r.supervisionPermille) - supervised)} of the independent time with your supervisor present instead`;
    const fits = total + extra <= r.monthMaxMinutes;
    lines.push([false, `${pct(supervised, total)} supervised. At least ${need} is needed. To reach it: ${fits ? `${hm(extra)} more supervised time, or ` : ''}${swap}.`]);
  }

  const range = `${r.monthMinMinutes / 60}–\u2060${r.monthMaxMinutes / 60}\u00a0h`; // kept on one line
  if (total < r.monthMinMinutes) lines.push([false, `${hm(total)} in total, ${hm(r.monthMinMinutes - total)} short. A month must be ${range}.`]);
  else if (total > r.monthMaxMinutes) lines.push([false, `${hm(total)} in total, ${hm(total - r.monthMaxMinutes)} over. A month must be ${range}.`]);
  else lines.push([true, `${hm(total)} in total. A month must be ${range}.`]);

  if (group > 0) {
    const most = `${r.groupMaxPermille / 10}%`;
    lines.push(group * 1000 <= r.groupMaxPermille * supervised
      ? [true, `Group is no more than ${most} of supervised time.`]
      : [false, `Group is more than ${most} of supervised time: ${hm(group)} group, ${hm(supervised - group)} individual.`]);
  }

  const observed = r.minObservationMinutes === null
    ? `${r.minObservations} observation with a client`
    : `${r.minObservationMinutes} minutes of observation with a client`;
  lines.push([null, `Not checked here: ${r.minContacts ? `at least ${r.minContacts} supervisor contacts and ` : 'at least '}${observed}.`]);
  return lines;
}

/** What was typed -> { problem } or { total, share, sets }. */
export function calculate({ type, independent, supervised, group }) {
  const times = [independent, supervised, group].map(([h, m]) => readTime(h, m));
  if (times.includes(null)) return { problem: 'Use numbers only: hours like 82 or 82.5, and minutes from 0 to 59.' };
  const [ind, sup, grp] = times;
  const total = ind + sup;
  if (total === 0) return { problem: 'Enter the month’s hours to see the percentage.' };
  if (total > LONGEST_MONTH) return { problem: 'That is more hours than a month has. Check the numbers.' };
  if (grp > sup) return { problem: 'Group time is part of supervised time, so it can’t be more than that.' };
  const month = { total, supervised: sup, group: grp };
  return { ...month, share: pct(sup, total), sets: { 2022: check(month, '2022', type), 2027: check(month, '2027', type) } };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('sup-calc');
  const out = document.getElementById('sup-out');
  const box = (id) => document.getElementById(id).value;
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? '' });
  const heads = { 2022: ['2022 requirements', 'If you apply before January 1, 2027'], 2027: ['2027 requirements', 'If you apply on or after January 1, 2027'] };

  const draw = () => {
    const r = calculate({
      type: box('s-type'),
      independent: [box('s-ind-h'), box('s-ind-m')],
      supervised: [box('s-sup-h'), box('s-sup-m')],
      group: [box('s-grp-h'), box('s-grp-m')],
    });
    if (r.problem) return out.replaceChildren(el('p', r.problem));
    const answer = el('p', '', 'calc-answer');
    answer.append(el('strong', `${r.share} supervised`), `: ${hm(r.supervised)} of ${hm(r.total)}.`);
    const sets = el('div', '', 'sup-sets');
    for (const set of ['2022', '2027']) {
      const part = el('div', '');
      const list = el('ul', '');
      for (const [met, words] of r.sets[set]) {
        const li = el('li', '', met === false ? 'short' : met === null ? 'calc-note' : '');
        if (met !== null) li.append(Object.assign(el('span', met ? '✓ ' : '✗ '), { ariaHidden: 'true' }), el('span', met ? 'Met: ' : 'Not met: ', 'sup-sr'));
        li.append(words);
        list.append(li);
      }
      part.append(el('h3', heads[set][0]), el('p', heads[set][1], 'calc-note'), list);
      sets.append(part);
    }
    out.replaceChildren(answer, sets, el('p', 'This is arithmetic on what you typed. Your supervisor and the BACB decide what counts.', 'calc-note'));
  };
  form.addEventListener('input', draw);
  form.addEventListener('change', draw);
  form.addEventListener('submit', (e) => e.preventDefault());
  draw();
}

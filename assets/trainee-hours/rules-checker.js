/**
 * /trainee-hours/2027-fieldwork-checker/: one month against every 2027 monthly
 * rule. The checks are the Trainee Hours app's own evaluate(); this page only
 * turns five boxes into the sessions it reads. Nothing typed is sent or stored.
 */
import { evaluate, hm } from './domain/engine.js';
import { RULES } from './domain/rules.js';
import { checks, el, live, para } from '../dom.js';

const LONGEST_MONTH = 31 * 24;

const number = (typed) => {
  const t = String(typed ?? '').trim();
  return t === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
};

/** What was typed -> { problem } or the app's verdict and the running total. */
export function checkMonth({ type, total, supervised, group, observed, soFar, unrestricted }) {
  const v = [total, supervised, group, observed, soFar, unrestricted].map(number);
  if (v.includes(null)) return { problem: 'Use plain numbers, like 82 or 82.5.' };
  const [t, s, g, o, all, un] = v;
  if (t === 0) return { problem: 'Type the month’s total hours to check it.' };
  if (t > LONGEST_MONTH) return { problem: 'That is more hours than a month has. Check the total.' };
  if (s > t) return { problem: 'Supervised hours are part of the total, so they can’t be more than it.' };
  if (g > s) return { problem: 'Group hours are part of supervised hours, so they can’t be more than them.' };
  if (o > t * 60) return { problem: 'Observation is in minutes, and it can’t be longer than the month’s hours.' };
  if (un > all) return { problem: 'Unrestricted hours are part of your hours so far, so they can’t be more than them.' };

  const minutes = (h) => Math.round(h * 60);
  const session = (id, mins, isSupervised, isGroup, observationMinutes) => ({ id, onDate: '2027-01-15', minutes: mins, supervised: isSupervised, group: isGroup, restricted: false, observationMinutes, supervisorId: 'one' });
  const sessions = [
    session('independent', minutes(t) - minutes(s), false, false, 0),
    session('individual', minutes(s) - minutes(g), true, false, Math.round(o)),
    session('group', minutes(g), true, true, 0),
  ];
  const verdict = evaluate(sessions, '2027', type);
  const lines = verdict.checks.filter((c) => c.id !== 'contacts').map((c) => [c.status === 'pass', c.message]);

  const rules = RULES['2027'][type];
  const need = rules.unrestrictedMinPermille / 10;
  const progress = all > 0
    ? {
        left: Math.max(0, minutes(rules.totalHours) - minutes(all)),
        target: rules.totalHours,
        share: Math.floor((minutes(un) * 1000) / minutes(all)) / 10,
        enough: minutes(un) * 1000 >= minutes(all) * rules.unrestrictedMinPermille,
        need,
      }
    : null;
  return { passes: verdict.passes, missed: verdict.failures.length, lines, note: verdict.countedNote, progress, total: hm(minutes(t)) };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('rules-check');
  const out = document.getElementById('rules-out');
  live(form, () => {
    const r = checkMonth(Object.fromEntries(new FormData(form)));
    if (r.problem) return out.replaceChildren(el('p', r.problem));
    out.replaceChildren(
      para([['b', r.passes ? 'This month meets all five 2027 checks.' : `This month misses ${r.missed} of the five 2027 checks.`]], 'calc-answer'),
      checks(r.lines),
    );
    if (r.note) out.append(el('p', r.note, 'calc-note'));
    if (r.progress) {
      const p = r.progress;
      out.append(
        el('p', p.left ? `${hm(p.left)} to go to ${p.target.toLocaleString('en-US')} hours, if every month so far counts.` : `You have typed ${p.target.toLocaleString('en-US')} hours or more.`, 'calc-note'),
        checks([[p.enough, `Unrestricted activities: ${p.share}% of your hours so far. At least ${p.need}% is needed by the end, not every month.`]]),
      );
    }
    out.append(el('p', 'This is arithmetic on what you typed. Your supervisor and the BACB decide what counts.', 'calc-note'));
  });
}

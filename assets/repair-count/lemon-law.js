/**
 * The state picker on /repair-count/lemon-law-by-state/. It puts your own two
 * counts beside the numbers on the state's page and draws no conclusion.
 * Nothing is sent or stored.
 */

/** A whole number from 0 to 999, null for an empty box, NaN for anything else. */
export function readCount(s) {
  const t = String(s).trim();
  if (t === '') return null;
  return /^\d{1,3}$/.test(t) ? Number(t) : NaN;
}

/** "3 of 4 repairs", and whether the number on the state's page is reached. */
export function compare(state, visits, days) {
  const out = [];
  const add = (have, need, what, over) => {
    if (have === null) return;
    if (Number.isNaN(have)) { out.push(`${what}: type a whole number.`); return; }
    const left = need - have;
    out.push(`${what}: you have ${have}, and the page says ${over ? `more than ${need - 1}` : need}. ${left > 0 ? `That is ${left} short.` : 'That number is reached.'}`);
  };
  add(visits, state.attempts, 'Repairs for the same defect');
  add(days, state.days, `${state.business ? 'Business days' : 'Days'} in the shop${state.same ? ' for the same defect' : ''}`, state.over);
  return out;
}

function start() {
  const form = document.getElementById('ll-form');
  const box = document.getElementById('ll-out');
  const states = JSON.parse(document.getElementById('ll-states').textContent);
  const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  const daysLabel = document.getElementById('ll-days-label');

  const show = () => {
    const code = form.elements.state.value;
    box.replaceChildren();
    box.hidden = !code;
    daysLabel.textContent = 'Days in the shop, in all';
    if (!code) return;
    const s = states.find((x) => x.code === code);
    if (!s) {
      const name = form.elements.state.selectedOptions[0].textContent;
      box.append(el('p', `We have no number for ${name}. Its official page could not be opened and read for our app, so we don’t show one. Ask the state attorney general’s consumer office.`));
      return;
    }
    if (s.business || s.same) daysLabel.textContent = `${s.business ? 'Business days' : 'Days'} in the shop${s.same ? ', same defect' : ''}`;
    box.append(el('h3', s.name));
    const ul = document.createElement('ul');
    for (const line of s.lines) ul.append(el('li', line));
    box.append(ul);
    const mine = compare(s, readCount(form.elements.visits.value), readCount(form.elements.days.value));
    for (const line of mine) { const p = el('p', line); p.className = 'calc-answer'; box.append(p); }
    if (mine.length) { const p = el('p', 'Reaching a number does not make a car a lemon by itself, and being short of one does not rule it out. The state’s program, an arbitrator or a lawyer decides.'); p.className = 'calc-note'; box.append(p); }
    if (s.notice) { const p = el('p', ` ${s.notice}`); p.prepend(el('strong', 'Telling the manufacturer:')); box.append(p); }
    if (s.note) box.append(el('p', s.note));
    const p = el('p', 'Official page: ');
    const a = el('a', s.cite); a.href = s.url; p.append(a); box.append(p);
  };
  form.addEventListener('input', show);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.hidden = false;
  show();
}

if (typeof document !== 'undefined') start();

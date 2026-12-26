/**
 * The two forms on /rabbitry-calendar/rabbit-pedigree-template/. Nothing is
 * sent anywhere. What is typed is kept in this browser's own storage, so a
 * reload doesn't lose it, until Clear is pressed.
 */
import { today } from './domain/dates.js';
import {
  CARD_COUNT, LIMITS, SLOTS, cardIsEmpty, cardSheet, nextDue, pedigreeIsEmpty, pedigreeSheet,
} from './pedigree-sheet.js';

const KEY = 'rabbit-pedigree-template';
const PAGES = { pedigree: 'letter landscape; margin: 0.4in', cards: 'letter portrait; margin: 0.35in' };
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

let uid = 0;
/** One labelled box. `path` says where its value lives in `state`. */
function field(label, path, { max, type = 'text', options, hint } = {}) {
  const id = `f${(uid += 1)}`;
  const input = options
    ? el('select', { id }, ...options.map(([value, text]) => el('option', { value, textContent: text })))
    : el('input', { id, type, ...(max ? { maxLength: max } : {}), ...(hint ? { placeholder: hint } : {}) });
  input.dataset.path = path;
  if (type === 'date') Object.assign(input, { min: '2000-01-01', max: '2099-12-31' });
  return el('div', { className: 'f' }, el('label', { htmlFor: id, textContent: label }), input);
}
const SEXES = [['', 'Not set'], ['doe', 'Doe'], ['buck', 'Buck']];

const blankState = () => ({ pedigree: { rabbits: {} }, cards: Array.from({ length: CARD_COUNT }, () => ({})), madeLine: true });

function load() {
  const state = blankState();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    Object.assign(state.pedigree, saved.pedigree);
    state.pedigree.rabbits = { ...saved.pedigree?.rabbits };
    state.cards = state.cards.map((c, i) => ({ ...saved.cards?.[i] }));
    state.madeLine = saved.madeLine !== false;
    return state;
  } catch {
    return blankState(); // storage is off or unreadable: start empty
  }
}
let state = load();
function save() {
  try {
    if (state.madeLine && pedigreeIsEmpty(state.pedigree) && state.cards.every(cardIsEmpty)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* storage is off: the page still works until it is closed */ }
}

/** "cards.0.bred" -> the object that holds it, and the key in it. */
function at(path) {
  const keys = path.split('.');
  const last = keys.pop();
  return [keys.reduce((o, k) => (o[k] ??= {}), state), last];
}

// ---------------------------------------------------------------- the forms

const pedForm = $('ped-form');
const cardForm = $('card-form');
const GROUPS = ['The rabbit', 'Parents', 'Grandparents', 'Great-grandparents'];

for (const [g, heading] of GROUPS.entries()) {
  const sets = SLOTS.filter((s) => s.generation === g).map(({ position, label }) => {
    const p = `pedigree.rabbits.${position}`;
    const set = el('fieldset', {}, el('legend', { textContent: label, className: g ? '' : 'sr' }),
      field('Ear number', `${p}.ear`, { max: LIMITS.ear }),
      field('Name', `${p}.name`, { max: LIMITS.name }),
      field('Weight', `${p}.weight`, { max: LIMITS.weight, hint: g ? '' : '8 lb 4 oz' }),
      field('Variety', `${p}.variety`, { max: LIMITS.variety }));
    if (!g) {
      set.append(
        field('Breed', 'pedigree.breed', { max: LIMITS.breed }),
        field('Sex', 'pedigree.sex', { options: SEXES }),
        field('Born', 'pedigree.born', { type: 'date' }),
        field('Your rabbitry', 'pedigree.rabbitry', { max: LIMITS.rabbitry }));
    }
    return set;
  });
  $('ped-fields').append(el('h3', { textContent: heading }), el('div', { className: `sets g${g}` }, ...sets));
}

const cardSets = state.cards.map((_, i) => {
  const p = `cards.${i}`;
  return el('fieldset', { hidden: true }, el('legend', { textContent: `Card ${i + 1}` }),
    field('Name or ear number', `${p}.name`, { max: LIMITS.card }),
    field('Breed', `${p}.breed`, { max: LIMITS.breed }),
    field('Variety', `${p}.variety`, { max: LIMITS.variety }),
    field('Sex', `${p}.sex`, { options: SEXES }),
    field('Born', `${p}.born`, { type: 'date' }),
    field('Bred', `${p}.bred`, { type: 'date' }),
    field('Due', `${p}.due`, { type: 'date' }),
    el('p', { className: 'warn', role: 'status' }));
});
$('card-fields').append(...cardSets);

/** Puts `state` into the boxes, and shows every card in use plus the first. */
function fillForms() {
  for (const input of document.querySelectorAll('[data-path]')) {
    const [o, k] = at(input.dataset.path);
    input.value = o[k] ?? '';
  }
  const last = state.cards.findLastIndex((c) => !cardIsEmpty(c));
  cardSets.forEach((s, i) => { s.hidden = i > Math.max(last, 0); });
  for (const box of document.querySelectorAll('[data-made]')) box.checked = state.madeLine;
}

// ---------------------------------------------------------------- the sheets

const pageRule = document.head.appendChild(el('style'));
const sheet = (part, blank) => (part === 'cards'
  ? cardSheet(blank ? [] : state.cards, { madeLine: state.madeLine })
  : pedigreeSheet(blank ? {} : state.pedigree, { madeLine: state.madeLine, printedOn: today() }));

/** What comes out of the printer, from our buttons or the browser's own menu. */
function setPrint(part, blank = false) {
  $('print-root').innerHTML = sheet(part, blank);
  pageRule.textContent = `@page { size: ${PAGES[part]}; }`;
}

function draw(part) {
  $('ped-preview').innerHTML = sheet('pedigree');
  $('card-preview').innerHTML = sheet('cards');
  state.cards.forEach((c, i) => {
    const buck = c.sex === 'buck';
    for (const k of ['bred', 'due']) cardSets[i].querySelector(`[data-path$=".${k}"]`).disabled = buck;
    cardSets[i].querySelector('.warn').textContent = !buck && c.bred && c.due && c.due <= c.bred ? 'Due is before bred. Check the two dates.' : '';
  });
  const shown = cardSets.filter((s) => !s.hidden).length;
  $('card-add').hidden = shown === CARD_COUNT;
  setPrint(part);
}

let part = 'pedigree';
for (const form of [pedForm, cardForm]) {
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', ({ target }) => {
    if (!target.dataset.path) return;
    part = form === cardForm ? 'cards' : 'pedigree';
    const [o, k] = at(target.dataset.path);
    if (k === 'bred') {
      o.due = nextDue(o.due, o.bred, target.value);
      form.querySelector(`[data-path="${target.dataset.path.replace(/bred$/, 'due')}"]`).value = o.due;
    }
    o[k] = target.value;
    save();
    draw(part);
  });
}

for (const box of document.querySelectorAll('[data-made]')) {
  box.addEventListener('change', () => {
    state.madeLine = box.checked;
    for (const other of document.querySelectorAll('[data-made]')) other.checked = box.checked;
    save();
    draw(part);
  });
}

$('card-add').addEventListener('click', () => {
  const next = cardSets.find((s) => s.hidden);
  next.hidden = false;
  next.querySelector('input').focus();
  draw((part = 'cards'));
});

// The page title becomes the suggested file name for "Save as PDF".
const title = document.title;
const FILE = { pedigree: 'rabbit-pedigree', cards: 'rabbit-cage-cards' };
window.addEventListener('afterprint', () => { document.title = title; });
for (const b of document.querySelectorAll('[data-print]')) {
  b.addEventListener('click', () => {
    part = b.dataset.print;
    setPrint(part, 'blank' in b.dataset);
    document.title = FILE[part];
    window.print();
  });
}

for (const b of document.querySelectorAll('[data-clear]')) {
  const which = b.dataset.clear;
  const undo = document.querySelector(`[data-undo="${which}"]`);
  const form = which === 'cards' ? cardForm : pedForm;
  let before = null;
  const show = (value) => {
    state = { ...state, [which]: value };
    save();
    fillForms();
    draw((part = which));
  };
  b.addEventListener('click', () => {
    before = state[which];
    show(blankState()[which]);
    undo.hidden = false;
  });
  undo.addEventListener('click', () => {
    show(before);
    undo.hidden = true;
    b.focus();
  });
  form.addEventListener('input', () => { undo.hidden = true; });
}

fillForms();
draw(part);
document.body.classList.add('ready');

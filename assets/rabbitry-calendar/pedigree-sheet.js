/**
 * What /rabbitry-calendar/rabbit-pedigree-template/ prints: a three-generation
 * pedigree and a sheet of eight cage cards, as HTML built from what was typed.
 * Pure, so the tests can check it without a browser. The pedigree has the same
 * grid and cell markup as the PDF the app makes; an empty box gets labelled
 * lines here, because this one may be filled in by hand.
 */
import { addDays, formatLongDay, isDay } from './domain/dates.js';
import { DEFAULT_RULES } from './domain/rules.js';
import { formatOz, parseWeight } from './domain/weight.js';

export const MADE_LINE = 'Made free at lonexa.ai/rabbitry-calendar';
export const CARD_COUNT = 8;
export const GENERATIONS = 3;

/** Longest entry each box takes, so the sheets always fit their page. */
export const LIMITS = { ear: 12, name: 40, variety: 30, weight: 14, breed: 30, rabbitry: 50, card: 40 };

export function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const trim = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const day = (v) => (isDay(v) ? formatLongDay(v) : '');
/** Long entries are set smaller instead of being cut off. */
const size = (text, limit) => (text.length > limit ? ' long' : '');

/**
 * The 15 boxes: 1 is the rabbit, the sire of box p is 2p and its dam 2p + 1.
 * `label` names each one on the form, such as "Sire’s dam".
 */
export const SLOTS = Array.from({ length: 2 ** (GENERATIONS + 1) - 1 }, (_, i) => {
  const position = i + 1;
  const path = position.toString(2).slice(1).split('').filter(Boolean).map((b) => (b === '0' ? 'sire' : 'dam'));
  const words = path.map((w, n) => (n < path.length - 1 ? `${w}’s` : w)).join(' ');
  return {
    position,
    generation: path.length,
    role: path.at(-1) ?? 'subject',
    label: words ? words[0].toUpperCase() + words.slice(1) : 'The rabbit',
  };
});

/** The grid, row by row. A box in generation g is 8 / 2^g rows tall. */
export function gridRows() {
  const rows = 2 ** GENERATIONS;
  return Array.from({ length: rows }, (_, r) =>
    SLOTS.flatMap((s) => {
      const span = rows / 2 ** s.generation;
      return (s.position - 2 ** s.generation) * span === r ? [{ ...s, span }] : [];
    }),
  );
}

/** "8 4" and "8.25" print as "8 lb 4 oz", as in the app. Anything else, such as "3.7 kg", prints as typed. */
export function weightText(typed) {
  const t = trim(typed);
  // The app's code reads kilograms and grams too; this sheet keeps them the way the breeder wrote them.
  if (/\d\s*(?:kgs?|kilos?|g|grams?)\b/i.test(t)) return t;
  return formatOz(parseWeight(t)) || t;
}

const FIELDS = ['ear', 'name', 'variety', 'weight'];
const isEmpty = (rabbit, fields = FIELDS) => fields.every((f) => !trim(rabbit?.[f]));
const nameOf = (r) => [trim(r?.ear), trim(r?.name)].filter(Boolean).join('  ');
const line = (label, cls = '') => `<span class="line${cls}"><i>${label}</i></span>`;

function cell(slot, rabbit) {
  const role = { sire: 'Sire', dam: 'Dam' }[slot.role] ?? '';
  const top = `<div class="role">${role}</div>`;
  if (isEmpty(rabbit)) {
    return `${top}<div class="lines">${line('Ear no.', ' short')}${line('Name')}${line('Variety')}${line('Weight', ' short')}</div>`;
  }
  const name = nameOf(rabbit) || 'Unnamed';
  const detail = [trim(rabbit.variety), weightText(rabbit.weight)].filter(Boolean).join(' · ');
  return `${top}<div class="name${size(name, 32)}">${escapeHtml(name)}</div>`
    + (detail ? `<div class="detail${size(detail, 34)}">${escapeHtml(detail)}</div>` : '');
}

const SUBJECT_FIELDS = ['rabbitry', 'breed', 'sex', 'born'];
export const pedigreeIsEmpty = (p) =>
  isEmpty(p, SUBJECT_FIELDS) && SLOTS.every((s) => isEmpty(p?.rabbits?.[s.position]));

/**
 * One Letter page, landscape. `p` is { rabbits: { 1: {ear, name, variety,
 * weight}, … 15 }, rabbitry, breed, sex, born }; leave it out for a blank one.
 */
export function pedigreeSheet(p = {}, { madeLine = true, printedOn = '' } = {}) {
  const rabbits = p.rabbits ?? {};
  const blank = pedigreeIsEmpty(p);
  const title = nameOf(rabbits[1]);
  const facts = [trim(p.breed), { doe: 'Doe', buck: 'Buck' }[p.sex], day(p.born) && `Born ${day(p.born)}`].filter(Boolean).join(' · ');
  const rabbitry = trim(p.rabbitry);
  const body = gridRows()
    .map((cells) => `<tr>${cells.map((s) => `<td rowspan="${s.span}" class="g${s.generation}">${cell(s, rabbits[s.position])}</td>`).join('')}</tr>`)
    .join('\n');
  const head = blank
    ? `<div class="head-lines">${line('Pedigree of', ' wide')}${line('Rabbitry', ' wide')}${line('Breed')}${line('Sex')}${line('Born')}</div>`
    : `<div><div class="title${size(title, 34)}">${escapeHtml(title || 'Rabbit pedigree')}</div><div class="facts">${escapeHtml(facts)}</div></div><div class="facts rabbitry">${escapeHtml(rabbitry)}</div>`;
  return `<div class="ped"><div class="head">${head}</div>
<table>${body}</table>
<div class="foot"><span>Pedigree from the breeder’s own records.</span>${madeLine ? `<span class="made">${MADE_LINE}</span>` : ''}<span>${blank || !isDay(printedOn) ? '' : `Printed ${day(printedOn)}`}</span></div></div>`;
}

/** The due date for a breeding day: the gestation calculator's own day count. '' until the date is whole. */
export const dueFor = (bred) => (isDay(bred) ? addDays(bred, DEFAULT_RULES.due.dayOffset) : '');

/**
 * The due date to show after the breeding day changes. A due date the breeder
 * typed is kept; an empty one, or one we worked out, follows the new day.
 */
export function nextDue(due, oldBred, newBred) {
  return !due || due === dueFor(oldBred) ? dueFor(newBred) : due;
}

const CARD_FIELDS = ['name', 'breed', 'variety', 'sex', 'born', 'bred', 'due'];
export const cardIsEmpty = (c) => isEmpty(c, CARD_FIELDS);

function card(c = {}) {
  const box = (label, text) =>
    `<div class="box"><i>${label}</i>${text ? `<b${text.length > 22 ? ' class="longer"' : text.length > 13 ? ' class="long"' : ''}>${escapeHtml(text)}</b>` : ''}</div>`;
  const name = trim(c.name);
  const sex = { doe: 'Doe', buck: 'Buck' }[c.sex];
  const sexBox = sex ? box('Sex', sex) : '<div class="box"><i>Sex</i><b class="pick"><s></s>Doe <s></s>Buck</b></div>';
  return `<div class="card"><div class="who${size(name, 20)}">${name ? escapeHtml(name) : '<i>Name or ear number</i>'}</div>`
    + `<div class="boxes">${box('Breed', trim(c.breed))}${box('Variety', trim(c.variety))}${sexBox}${box('Born', day(c.born))}`
    + (c.sex === 'buck' ? '' : `${box('Bred', day(c.bred))}${box('Due', day(c.due))}`)
    + '</div></div>';
}

/** One Letter page, upright: always eight cards, with any that aren't filled in left blank. */
export function cardSheet(cards = [], { madeLine = true } = {}) {
  const all = Array.from({ length: CARD_COUNT }, (_, i) => card(cards[i]));
  return `<div class="cards"><div class="grid">${all.join('\n')}</div>${madeLine ? `<div class="foot"><span class="made">${MADE_LINE}</span></div>` : ''}</div>`;
}

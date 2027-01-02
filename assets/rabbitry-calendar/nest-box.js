/**
 * The picker and cut list on /rabbitry-calendar/rabbit-nest-box-size/.
 * Dates are the gestation calculator's own gestation(), which runs the app's
 * dates.js, rules.js and schedule.js. Sizes are inside measurements in inches,
 * each one published by a source in data/rabbitry-nest-box-sources.json.
 * Nothing is sent or stored.
 */
import { today as localToday } from './domain/dates.js';
import { DEFAULT_RULES } from './domain/rules.js';
import { gestation, usDay } from './gestation.js';

/** The box to build for each of ARBA's four weight groups. upTo is pounds. */
export const SIZES = {
  small: { name: 'Small', upTo: 4.3, length: 14, width: 9, height: 9, lip: 5 },
  medium: { name: 'Medium', upTo: 8.8, length: 16, width: 10, height: 10, lip: 5 },
  large: { name: 'Large', upTo: 11.9, length: 18, width: 12, height: 12, lip: 7 },
  // No source gives a giant size. These are the largest figures published for any breed: a floor to start from.
  giant: { name: 'Giant', upTo: Infinity, length: 20, width: 12, height: 14, lip: 8 },
};

/**
 * ARBA's care recommendations, Table 1-B (breeds by maximum senior weight). Three
 * aren't in that table, so they go by the maximum on ARBA's breed page:
 * Lionhead 3.75 lb, English Angora 7.5 lb, Californian 10.5 lb.
 */
export const BREEDS = {
  small: ['American Fuzzy Lop', 'Britannia Petite', 'Dwarf Hotot', 'Himalayan', 'Holland Lop', 'Jersey Wooly', 'Lionhead', 'Mini Rex', 'Netherland Dwarf', 'Polish'],
  medium: ['Dutch', 'English Angora', 'English Spot', 'Florida White', 'Havana', 'Lilac', 'Mini Lop', 'Mini Satin', 'Silver', 'Standard Chinchilla', 'Tan', 'Thrianta'],
  large: ['American', 'American Chinchilla', 'Belgian Hare', 'Beveren', 'Blanc de Hotot', 'Californian', 'Champagne d’Argent', 'Cinnamon', 'Creme d’Argent', 'French Angora', 'Harlequin', 'New Zealand', 'Palomino', 'Rex', 'Rhinelander', 'Satin', 'Satin Angora', 'Silver Fox', 'Silver Marten'],
  giant: ['Checkered Giant', 'English Lop', 'Flemish Giant', 'French Lop', 'Giant Angora', 'Giant Chinchilla'],
};

export const sizeForBreed = (breed) => Object.keys(BREEDS).find((k) => BREEDS[k].includes(breed)) ?? null;

/** ARBA's groups: under 4.4 lb, 4.4 to 8.8, 8.8 to 11.9, over 11.9. */
export function sizeForWeight(weight, unit = 'lb') {
  const n = Number(weight);
  if (!Number.isFinite(n) || n <= 0) return null;
  const lb = Math.round((unit === 'kg' ? n / 0.45359237 : n) * 10) / 10;
  if (lb < 1 || lb > 35) return null;
  return Object.keys(SIZES).find((k) => lb <= SIZES[k].upTo);
}

/** How much of each side stays full height at the back. The top board covers it. */
export const TOP_DEPTH = 6;

/**
 * Every panel for a box with these inside measurements, in plywood t inches thick.
 * The floor sits inside the four walls. Front and back fit between the sides.
 * Height and lip are measured from the top of the floor.
 */
export function cutList({ length, width, height, lip }, t = 0.5) {
  const nums = [length, width, height, lip].map(Number);
  if (nums.some((n) => !Number.isFinite(n))) return { error: 'Fill in all four measurements.' };
  const [L, W, H, F] = nums;
  if (L < 10 || L > 36) return { error: 'Inside length has to be 10 to 36 inches.' };
  if (W < 7 || W > 24) return { error: 'Inside width has to be 7 to 24 inches.' };
  if (H < 7 || H > 24) return { error: 'Inside height has to be 7 to 24 inches.' };
  if (F < 3 || F > H - 2) return { error: 'The front lip has to be at least 3 inches, and at least 2 inches lower than the back.' };
  return {
    inside: { length: L, width: W, height: H, lip: F }, t,
    pieces: [
      { id: 'side', name: 'Side', count: 2, a: L + 2 * t, b: H + t, frontEdge: F + t, flat: TOP_DEPTH },
      { id: 'back', name: 'Back', count: 1, a: W, b: H + t },
      { id: 'front', name: 'Front', count: 1, a: W, b: F + t },
      { id: 'floor', name: 'Floor', count: 1, a: L, b: W },
      { id: 'top', name: 'Top board', count: 1, a: W + 2 * t, b: TOP_DEPTH },
    ],
  };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const GLYPHS = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
/** 12.75 -> "12¾", 8.0625 -> "8 1/16", to the nearest sixteenth. */
export function inches(n) {
  const s = Math.round(n * 16);
  const whole = Math.floor(s / 16);
  const r = s % 16;
  if (!r) return String(whole);
  const g = gcd(r, 16);
  const part = `${r / g}/${16 / g}`;
  if (GLYPHS[part]) return `${whole || ''}${GLYPHS[part]}`;
  return `${whole ? `${whole} ` : ''}${part}`;
}
export const cm = (n) => Math.round(n * 2.54);
export const mm = (n) => Math.round(n * 25.4);

/** The side panel, drawn to scale: back at the left, front lip at the right. */
export function sideDrawing(list) {
  const s = list.pieces[0];
  const k = 300 / s.a;
  const [x, y, w, h] = [90, 34, 300, s.b * k];
  const fx = x + s.flat * k;
  const fy = y + (s.b - s.frontEdge) * k;
  const base = y + h;
  const label = (tx, ty, text, anchor = 'middle') => `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}">${text} in</text>`;
  return `<svg viewBox="0 0 480 ${(base + 32).toFixed(0)}" role="img" aria-label="Side panel: ${inches(s.a)} inches long, ${inches(s.b)} inches tall at the back, flat for ${inches(s.flat)} inches, then sloping to ${inches(s.frontEdge)} inches at the front">`
    + `<path class="waste" d="M${fx.toFixed(1)} ${y}H${x + w}V${fy.toFixed(1)}"/>`
    + `<path class="panel" d="M${x} ${y}H${fx.toFixed(1)}L${x + w} ${fy.toFixed(1)}V${base.toFixed(1)}H${x}Z"/>`
    + label((x + fx) / 2, y - 10, inches(s.flat)) + label(x - 8, y + h / 2 + 5, inches(s.b), 'end')
    + label(x + w + 8, (fy + base) / 2 + 5, inches(s.frontEdge), 'start') + label(x + w / 2, base + 22, inches(s.a))
    + `<text x="${x + 12}" y="${(base - 12).toFixed(1)}" text-anchor="start">back</text><text x="${x + w - 12}" y="${(base - 12).toFixed(1)}" text-anchor="end">front</text></svg>`;
}

if (typeof document !== 'undefined' && document.getElementById('nest-form')) {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const form = $('nest-form');
  const cut = $('cut-form');
  const DIMS = ['length', 'width', 'height', 'lip'];
  let size = null;

  for (const [key, names] of Object.entries(BREEDS)) {
    const g = el('optgroup');
    g.label = `${SIZES[key].name} breeds`;
    for (const n of names) g.append(new Option(n, n));
    form.breed.append(g);
  }

  const drawCut = () => {
    const dims = Object.fromEntries(DIMS.map((d) => [d, cut[d].value === '' ? NaN : Number(cut[d].value)]));
    const list = cutList(dims, Number(cut.thick.value));
    $('cut-error').textContent = list.error ?? '';
    $('cut-sheet').hidden = Boolean(list.error);
    $('cut-print').disabled = Boolean(list.error);
    if (list.error) return;
    const i = list.inside;
    $('cut-title').textContent = `Nest box ${inches(i.length)} × ${inches(i.width)} × ${inches(i.height)} in inside, front lip ${inches(i.lip)} in`;
    $('cut-body').replaceChildren(...list.pieces.map((p) => {
      const tr = el('tr');
      tr.append(el('td', p.name), el('td', String(p.count)), el('td', `${inches(p.a)} × ${inches(p.b)}`), el('td', `${mm(p.a)} × ${mm(p.b)}`));
      return tr;
    }));
    $('cut-drawing').innerHTML = sideDrawing(list);
  };

  const setSize = (key) => {
    if (key === size) return;
    size = key;
    if (!key) return;
    for (const d of DIMS) cut[d].value = SIZES[key][d];
    drawCut();
  };

  const draw = () => {
    const out = $('nest-out');
    out.replaceChildren();
    const byBreed = form.breed.value;
    const key = byBreed ? sizeForBreed(byBreed) : sizeForWeight(form.weight.value, form.unit.value);
    const g = gestation(form.bred.value);
    $('cut-dates').textContent = g.error ? '' : `Bred ${usDay(form.bred.value)}. Box in ${usDay(g.nest_box)}. Due ${usDay(g.due)}. Box out ${usDay(g.box_out)} if she kindles on the due date.`;
    if (!key) {
      out.append(el('p', form.weight.value ? 'Enter an adult weight from 1 to 35 pounds.' : 'Pick a breed, or enter her adult weight.', 'calc-answer'));
    } else {
      const s = SIZES[key];
      const p = el('p', `${s.name} box: `, 'calc-answer');
      p.append(el('strong', `${key === 'giant' ? 'at least ' : ''}${s.length} × ${s.width} × ${s.height} in`));
      out.append(p, el('p', `${cm(s.length)} × ${cm(s.width)} × ${cm(s.height)} cm inside (length, width, height). Front lip ${s.lip} in (${cm(s.lip)} cm).`, 'calc-note'));
      if (key === 'giant') out.append(el('p', 'No source we found gives a giant size. Measure her, and go a few inches longer and wider than she is.', 'calc-note'));
    }
    setSize(key);
    if (g.error) {
      out.append(el('p', g.error, 'calc-note'));
      return;
    }
    const body = el('tbody');
    const day = (step) => DEFAULT_RULES[step].dayOffset;
    for (const [name, on] of [
      [`Put the box in (day ${day('nest_box')})`, g.nest_box], [`Due (day ${day('due')})`, g.due],
      [`Take the box out (${day('box_out')} days after birth)`, g.box_out],
    ]) {
      const tr = el('tr');
      tr.append(el('td', name), el('td', usDay(on)));
      body.append(tr);
    }
    const table = el('table');
    table.append(body);
    out.append(table, el('p', `The last date assumes she kindles on the due date. If she’s early or late, count ${day('box_out')} days from the birth. No litter by ${usDay(g.late_check, false)}? Leave the box in and check on her.`, 'calc-note'));
  };

  if (!form.bred.value) form.bred.value = localToday();
  if (!form.breed.value && !form.weight.value) form.breed.value = 'New Zealand';
  form.addEventListener('submit', (e) => e.preventDefault());
  cut.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    if (e.target === form.breed && form.breed.value) form.weight.value = '';
    if (e.target === form.weight && form.weight.value) form.breed.value = '';
    draw();
  });
  cut.addEventListener('input', drawCut);
  $('cut-print').addEventListener('click', () => window.print());
  $('cut').hidden = false;
  draw();
}

/**
 * The card maker on /cut-chaser/swim-cut-card/. The cut and the gap come from
 * the app's own code and table (./domain/); this file adds the words, the
 * picture and the form. The picture is drawn on a canvas in the browser.
 * Nothing is sent, and nothing is stored: the name lives in its text box only.
 */
import { AGE_GROUPS, AGE_GROUP_LABEL } from './domain/age.js';
import { standing } from './domain/cuts.js';
import { COURSES, COURSE_LONG, GENDER_LABEL, splitEvent } from './domain/events.js';
import { eventsWithStandards, nationalCuts } from './domain/standards.js';
import { formatGap, formatTime, parseTime } from './domain/time.js';

export const CREDIT = 'Cut Chaser, lonexa.ai/cut-chaser';
export const SOURCE = 'USA Swimming 2024–2028 motivational times. Not affiliated or endorsed.';
export const NAME_MAX = 20;
export const SIZES = { square: { w: 1080, h: 1080 }, tall: { w: 1080, h: 1920 } };

const STROKE_LONG = { free: 'Freestyle', back: 'Backstroke', breast: 'Breaststroke', fly: 'Butterfly', im: 'Individual Medley' };
/** "400 im" -> "400 Individual Medley". */
export function eventLong(event) {
  const e = splitEvent(event);
  return `${e.distance} ${STROKE_LONG[e.stroke]}`;
}

/** The same race in another pool: 500 yards is swum as 400 meters. */
const YARDS_TO_METERS = { '500 free': '400 free', '1000 free': '800 free', '1650 free': '1500 free' };
/** The event to select after the age group, course or gender changes. */
export function keepEvent(event, events) {
  if (events.includes(event)) return event;
  const twin = YARDS_TO_METERS[event] ?? Object.keys(YARDS_TO_METERS).find((k) => YARDS_TO_METERS[k] === event);
  return events.includes(twin) ? twin : events[0];
}

const secondsOrMinutes = (cs) => (cs < 6000 ? `${formatGap(cs)} seconds` : formatGap(cs));

/** What a time earns. Returns { error }, or the standing with the words for it. */
export function makeCard({ age, gender, course, event, time }) {
  const cuts = nationalCuts(course, age, gender, event);
  if (!cuts.length) return { error: 'There is no motivational time for that event at this age. Pick another event.' };
  const cs = parseTime(time ?? '');
  if (cs === null) return { error: 'Type a time like 1:05.32 or 28.09.' };
  // Well under any real swim: a slip in the time, the event or the pool.
  if (cs < cuts.at(-1).cs * 0.75) return { error: `${formatTime(cs)} is far faster than the top cut for this event. Check the time, the event and the pool.` };
  const { made, next, gapCs, ladder } = standing(cs, cuts);
  const gap = next ? secondsOrMinutes(gapCs) : null;
  return {
    age, gender, course, event, cs, made, next, gapCs, ladder,
    time: formatTime(cs),
    title: eventLong(event),
    group: `${GENDER_LABEL[gender]} ${AGE_GROUP_LABEL[age]}`,
    pool: COURSE_LONG[course],
    headline: made ? `Made the ${made.name} cut` : `Next up: ${next.name}`,
    line: !next ? 'The fastest of the six cuts' : made ? `${gap} to ${next.name}` : `${gap} to go`,
    sentence: !next
      ? `${formatTime(cs)} makes AAAA, the fastest of the six cuts.`
      : made
        ? `${formatTime(cs)} makes the ${made.name} cut (${formatTime(made.cs)}). ${next.name} is ${formatTime(next.cs)}: ${gap} to go.`
        : `${formatTime(cs)} is a time to build on. The first cut is ${next.name}, ${formatTime(next.cs)}: ${gap} to go.`,
    check: cs > cuts[0].cs * 3 ? 'That is a long time for this event. If it looks wrong, check the time and the event.' : '',
  };
}

/** A time that just makes A, for the picture shown before anyone types. */
export function exampleTime({ age, gender, course, event }) {
  const a = nationalCuts(course, age, gender, event).find((c) => c.name === 'A');
  return formatTime(a.cs - 15);
}

/** Letters as typed, without line breaks or invisible characters, at most NAME_MAX long. */
export function cleanName(text) {
  const t = String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim();
  return [...t].slice(0, NAME_MAX).join('').trim();
}
export const looksLikeFullName = (name) => /\S{2,} \S{2,}/.test(name);

/** The saved file's name. It never holds the swimmer's name. */
export const fileName = (card, size) => `swim-cut-card-${card.event.replace(' ', '-')}-${card.course}-${size}.png`;

// ---------------------------------------------------------------- the picture

const INK = '#07101F';
const BG = '#0D141F';
const TEXT = '#E6ECF4';
const MUTED = '#9FAFC4';
const ACCENT = '#7EA3FF';
const LINE = '#3B4C68';
const LEFT = 80;
const WIDE = 920;

/**
 * Everything on the picture, as a list of shapes and lines of text with their
 * sizes settled, so a test can check that all of it fits. `measure(text, size,
 * weight)` returns a width in pixels.
 */
export function layout({ card, name = '', size, example = false }, measure) {
  const { w, h } = SIZES[size];
  const ops = [{ kind: 'box', x: 0, y: 0, w, h, r: 0, fill: BG }];
  const text = (t, x, y, px, { color = TEXT, weight = 700, max = WIDE, align = 'left' } = {}) => {
    const full = measure(t, px, weight);
    ops.push({ kind: 'text', text: t, x, y, size: full > max ? Math.floor((px * max) / full) : px, color, weight, max, align });
  };
  const tall = size === 'tall';
  // Phone apps cover the top and bottom of a tall picture, so its content stays between 250 and 1640.
  const at = tall
    ? { name: 306, event: name ? 412 : 372, sub: name ? 478 : 438, time: 740, head: 876, next: 1530, source: 1592, credit: 1636 }
    : { name: 112, event: name ? 214 : 176, sub: name ? 274 : 234, time: 512, head: 634, next: 896, source: 970, credit: 1014 };

  if (name) text(name, LEFT, at.name, 56, { color: ACCENT, max: example ? 640 : WIDE });
  text(card.title, LEFT, at.event, 88);
  text(`${card.group}, ${card.pool.toLowerCase()}`, LEFT, at.sub, 40, { color: MUTED, weight: 600 });
  text(card.time, LEFT - 6, at.time, 236, { max: WIDE + 6 });
  text(card.headline, LEFT, at.head, 92, { color: ACCENT });

  // The ladder: a lane rope across the square card, a climb up the tall one.
  const step = (s, x, y, bw, bh, r) => {
    const isNext = s.cut === card.next;
    ops.push({ kind: 'box', x, y, w: bw, h: bh, r, fill: s.made ? ACCENT : null, stroke: s.made ? null : isNext ? ACCENT : LINE });
    return s.made ? INK : isNext ? TEXT : MUTED;
  };
  if (tall) {
    [...card.ladder].reverse().forEach((s, i) => {
      const y = 932 + i * 88;
      const color = step(s, LEFT, y, WIDE, 74, 37);
      text(s.cut.name, LEFT + 40, y + 52, 42, { color, max: 300 });
      text(formatTime(s.cut.cs), LEFT + WIDE - 40, y + 52, 42, { color, max: 400, align: 'right' });
    });
  } else {
    const bw = (WIDE - 5 * 10) / 6;
    card.ladder.forEach((s, i) => {
      const x = LEFT + i * (bw + 10);
      const color = step(s, x, 696, bw, 72, 36);
      text(s.cut.name, x + bw / 2, 746, 38, { color, max: bw - 30, align: 'center' });
      text(formatTime(s.cut.cs), x + bw / 2, 806, 30, { color: MUTED, weight: 600, max: bw - 4, align: 'center' });
    });
  }
  text(card.line, LEFT, at.next, 52);
  text(SOURCE, LEFT, at.source, 24, { color: MUTED, weight: 600 });
  text(CREDIT, LEFT, at.credit, 28, { color: MUTED, weight: 600 });
  if (example) text('EXAMPLE', LEFT + WIDE, at.name, 34, { color: MUTED, weight: 600, max: 240, align: 'right' });
  return ops;
}

const font = (size, weight) => `${weight} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`;

export function paint(canvas, spec) {
  const { w, h } = SIZES[spec.size];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  const measure = (t, size, weight) => {
    c.font = font(size, weight);
    return c.measureText(t).width;
  };
  for (const o of layout(spec, measure)) {
    if (o.kind === 'text') {
      c.font = font(o.size, o.weight);
      c.textAlign = o.align;
      c.fillStyle = o.color;
      c.fillText(o.text, o.x, o.y);
      continue;
    }
    c.beginPath();
    if (o.r) c.roundRect(o.x, o.y, o.w, o.h, o.r);
    else c.rect(o.x, o.y, o.w, o.h);
    if (o.fill) {
      c.fillStyle = o.fill;
      c.fill();
    }
    if (o.stroke) {
      c.strokeStyle = o.stroke;
      c.lineWidth = 4;
      c.stroke();
    }
  }
}

// ---------------------------------------------------------------- the page

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const form = $('card-form');
  const [age, gender, course, event, time, name] = ['c-age', 'c-gender', 'c-course', 'c-event', 'c-time', 'c-name'].map($);
  const [out, img, save, said, hint] = ['card-out', 'card-img', 'card-save', 'card-said', 'c-name-hint'].map($);
  const canvas = document.createElement('canvas');
  const fill = (select, pairs, value) => select.replaceChildren(...pairs.map(([v, label]) => new Option(label, v, false, v === value)));

  // The table pages link here with their own age group: ?age=11-12&gender=M
  const asked = new URLSearchParams(location.search);
  const pick = (key, allowed, usual) => (allowed.includes(asked.get(key)) ? asked.get(key) : usual);
  fill(age, AGE_GROUPS.map((a) => [a, AGE_GROUP_LABEL[a]]), pick('age', AGE_GROUPS, '10U'));
  fill(gender, Object.entries(GENDER_LABEL), pick('gender', ['F', 'M'], 'F'));
  fill(course, COURSES.map((c) => [c, COURSE_LONG[c]]), 'scy');
  const fillEvents = () => {
    const events = eventsWithStandards(course.value, age.value, gender.value);
    fill(event, events.map((e) => [e, eventLong(e)]), keepEvent(event.value, events));
  };

  const values = () => ({ age: age.value, gender: gender.value, course: course.value, event: event.value, time: time.value });
  const sizeNow = () => form.querySelector('input[name="size"]:checked').value;
  const spec = () => {
    const v = values();
    const example = time.value.trim() === '';
    const card = makeCard(example ? { ...v, time: exampleTime(v) } : v);
    return { card, name: cleanName(name.value), size: sizeNow(), example };
  };

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = (t) => Promise.race([Promise.all([600, 700].map((n) => document.fonts.load(font(40, n), t))), wait(1500)]).catch(() => {});
  let turn = 0;
  let shown = '';
  /** Draws the picture. Resolves to its file, or null if a newer change overtook it. */
  async function picture(s) {
    const mine = ++turn;
    await fonts(`${s.name} Aa0`);
    if (mine !== turn) return null;
    paint(canvas, s);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (mine !== turn || !blob) return null;
    if (shown) URL.revokeObjectURL(shown);
    shown = URL.createObjectURL(blob);
    img.src = shown;
    img.width = SIZES[s.size].w;
    img.height = SIZES[s.size].h;
    img.alt = `${s.example ? 'Example card' : 'Your card'}: ${s.card.title}, ${s.card.time}. ${s.card.headline}. ${s.card.line}.`;
    img.className = s.size;
    img.hidden = false;
    return blob;
  }

  const say = (cls, t) => {
    const p = out.appendChild(document.createElement('p'));
    p.className = cls;
    p.textContent = t;
  };
  let timer = 0;
  function update() {
    const s = spec();
    said.textContent = '';
    hint.hidden = !looksLikeFullName(s.name);
    out.replaceChildren();
    clearTimeout(timer);
    if (s.card.error) {
      turn++; // drop a picture still being drawn
      img.hidden = true;
      say('calc-answer', s.card.error);
      return;
    }
    say('calc-answer', s.example ? 'Type a time to see the cut it makes. The picture below is an example.' : s.card.sentence);
    if (!s.example && s.card.check) say('calc-note', s.card.check);
    timer = setTimeout(() => picture(s), 150);
  }

  async function download() {
    const s = spec();
    if (s.example || s.card.error) {
      said.textContent = s.example ? 'Type a time first.' : s.card.error;
      time.focus();
      return;
    }
    clearTimeout(timer);
    const blob = await picture(s);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(s.card, s.size);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    said.textContent = 'Picture saved to your downloads. If nothing saved, press and hold the picture and choose Save.';
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    if ([age, gender, course].includes(e.target)) fillEvents();
    update();
  });
  save.addEventListener('click', download);
  fillEvents();
  update();
}

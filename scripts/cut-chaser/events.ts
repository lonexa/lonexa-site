/**
 * Courses, strokes and events.
 *
 * An event is a string like "100 free": distance then stroke, which is how a
 * results sheet and the standards PDFs both name it. A time only means
 * anything with its course — a 100 in yards is not a 100 in metres — so
 * every swim and every cut carries one.
 */
export type Course = 'scy' | 'lcm' | 'scm';
export type Stroke = 'free' | 'back' | 'breast' | 'fly' | 'im';
export type Gender = 'F' | 'M';

export const COURSES: readonly Course[] = ['scy', 'lcm', 'scm'];

export const COURSE_LABEL: Record<Course, string> = {
  scy: 'SCY',
  lcm: 'LCM',
  scm: 'SCM',
};

export const COURSE_LONG: Record<Course, string> = {
  scy: 'Short course yards',
  lcm: 'Long course meters',
  scm: 'Short course meters',
};

export const STROKES: readonly Stroke[] = ['free', 'back', 'breast', 'fly', 'im'];

export const STROKE_LABEL: Record<Stroke, string> = {
  free: 'Free',
  back: 'Back',
  breast: 'Breast',
  fly: 'Fly',
  im: 'IM',
};

/** Distances swum in each course, per stroke. Yards swim 500/1000/1650 where metres swim 400/800/1500. */
export const DISTANCES: Record<Course, Record<Stroke, readonly number[]>> = {
  scy: { free: [50, 100, 200, 500, 1000, 1650], back: [50, 100, 200], breast: [50, 100, 200], fly: [50, 100, 200], im: [100, 200, 400] },
  lcm: { free: [50, 100, 200, 400, 800, 1500], back: [50, 100, 200], breast: [50, 100, 200], fly: [50, 100, 200], im: [200, 400] },
  scm: { free: [50, 100, 200, 400, 800, 1500], back: [50, 100, 200], breast: [50, 100, 200], fly: [50, 100, 200], im: [100, 200, 400] },
};

export function eventKey(distance: number, stroke: Stroke): string {
  return `${distance} ${stroke}`;
}

export function splitEvent(event: string): { distance: number; stroke: Stroke } | null {
  const m = event.match(/^(\d+) (free|back|breast|fly|im)$/);
  if (!m) return null;
  return { distance: Number(m[1]), stroke: m[2] as Stroke };
}

/** "100 back" → "100 Back". */
export function eventLabel(event: string): string {
  const e = splitEvent(event);
  return e ? `${e.distance} ${STROKE_LABEL[e.stroke]}` : event;
}

/** Every event swum in a course, in meet-programme order: stroke, then distance. */
export function eventsFor(course: Course): string[] {
  return STROKES.flatMap((s) => DISTANCES[course][s].map((d) => eventKey(d, s)));
}

/** Sort events into programme order (free, back, breast, fly, IM; shorter first). */
export function compareEvents(a: string, b: string): number {
  const x = splitEvent(a);
  const y = splitEvent(b);
  if (!x || !y) return a.localeCompare(b);
  return STROKES.indexOf(x.stroke) - STROKES.indexOf(y.stroke) || x.distance - y.distance;
}

export const GENDER_LABEL: Record<Gender, string> = { F: 'Girls', M: 'Boys' };

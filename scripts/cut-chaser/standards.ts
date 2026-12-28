import { AGE_GROUPS, type AgeGroup } from './age.ts';
import type { Course, Gender } from './events.ts';
import { compareEvents } from './events.ts';
import { STANDARDS_DATA } from './standards.data.ts';

/**
 * The national motivational standards, looked up.
 *
 * Six levels per event, B (slowest) to AAAA (fastest). The table is the
 * USA Swimming 2024–2028 age-group motivational times, from USA Swimming's
 * own PDF as revised in 2025 (which added the 50s of stroke for 13 and over
 * in every course), bundled with the app so it works on a pool deck with no
 * signal. rules/standards-citations.csv gives the PDF page for every row.
 */
export const CUT_LEVELS = ['B', 'BB', 'A', 'AA', 'AAA', 'AAAA'] as const;
export type CutLevel = (typeof CUT_LEVELS)[number];

export const STANDARDS_NAME = 'USA Swimming 2024–2028 motivational standards';
export const STANDARDS_SHORT = 'USA Swimming motivational';

export interface Cut {
  /** "A", "AAAA", or a family's own name for a meet cut: "Sectionals". */
  name: string;
  cs: number;
  /** Where the cut came from: the national table or one the family typed in. */
  kind: 'national' | 'custom';
  id?: string;
}

type Table = Record<string, Record<string, Record<string, Record<string, readonly number[]>>>>;
const DATA = STANDARDS_DATA as unknown as Table;

/** The national cuts for one event, slowest first; empty where the table has none. */
export function nationalCuts(course: Course, group: AgeGroup, gender: Gender, event: string): Cut[] {
  const row = DATA[course]?.[group]?.[gender]?.[event];
  if (!row) return [];
  return CUT_LEVELS.map((name, i) => ({ name, cs: row[i] as number, kind: 'national' as const }));
}

/** Events the table covers for this course, group and gender, in programme order. */
export function eventsWithStandards(course: Course, group: AgeGroup, gender: Gender): string[] {
  return Object.keys(DATA[course]?.[group]?.[gender] ?? {}).sort(compareEvents);
}

export function hasStandards(course: Course, group: AgeGroup, gender: Gender, event: string): boolean {
  return Boolean(DATA[course]?.[group]?.[gender]?.[event]);
}

/** How many event rows the bundled table holds. */
export function tableSize(): number {
  let n = 0;
  for (const c of Object.values(DATA)) for (const g of AGE_GROUPS) for (const s of Object.values(c[g] ?? {})) n += Object.keys(s).length;
  return n;
}

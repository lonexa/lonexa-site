// The app's src/domain/standards.ts with type annotations stripped by
// scripts/cut-chaser-cut-card.mjs. Do not edit.
import { AGE_GROUPS,               } from './age.js';

import { compareEvents } from './events.js';
import { STANDARDS_DATA } from './standards.data.js';

/**
 * The national motivational standards, looked up.
 *
 * Six levels per event, B (slowest) to AAAA (fastest). The table is the
 * USA Swimming 2024–2028 age-group motivational times, from USA Swimming's
 * own PDF as revised in 2025 (which added the 50s of stroke for 13 and over
 * in every course), bundled with the app so it works on a pool deck with no
 * signal. rules/standards-citations.csv gives the PDF page for every row.
 */
export const CUT_LEVELS = ['B', 'BB', 'A', 'AA', 'AAA', 'AAAA']         ;


export const STANDARDS_NAME = 'USA Swimming 2024–2028 motivational standards';
export const STANDARDS_SHORT = 'USA Swimming motivational';











const DATA = STANDARDS_DATA                    ;

/** The national cuts for one event, slowest first; empty where the table has none. */
export function nationalCuts(course        , group          , gender        , event        )        {
  const row = DATA[course]?.[group]?.[gender]?.[event];
  if (!row) return [];
  return CUT_LEVELS.map((name, i) => ({ name, cs: row[i]          , kind: 'national'          }));
}

/** Events the table covers for this course, group and gender, in programme order. */
export function eventsWithStandards(course        , group          , gender        )           {
  return Object.keys(DATA[course]?.[group]?.[gender] ?? {}).sort(compareEvents);
}

export function hasStandards(course        , group          , gender        , event        )          {
  return Boolean(DATA[course]?.[group]?.[gender]?.[event]);
}

/** How many event rows the bundled table holds. */
export function tableSize()         {
  let n = 0;
  for (const c of Object.values(DATA)) for (const g of AGE_GROUPS) for (const s of Object.values(c[g] ?? {})) n += Object.keys(s).length;
  return n;
}

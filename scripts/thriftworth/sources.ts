/**
 * The not-a-government-app notice and every source the app relies on.
 *
 * Google Play rejected a sister app on 2026-12-13 under the Misleading Claims
 * policy ("Insufficient Sources Provided"): an app that shows government
 * information must name every source in its store description, as working
 * links, and say plainly that it does not represent a government entity. This
 * one module is what the Sources screen, the Settings card and the store
 * description share; `sources.test.ts` fails if `store/listing.md` drifts from
 * it.
 *
 * Pure: no React, so `node --test` can load it.
 */
import { GUIDE } from './guide.ts';
import { RULES } from './rules.ts';

export const DISCLAIMER =
  'ThriftWorth does not represent a government entity. It is an independent app made by Lonexa LLC, with no connection to the Internal Revenue Service (IRS) or any other agency, and the IRS has not reviewed or approved it. It files nothing for you and is not tax advice.';

/** One line, for the first screen. Tapping it opens the Sources screen. */
export const DISCLAIMER_SHORT = 'Not a government app. Not affiliated with the IRS.';

export interface Source {
  /** What this page is the source for, in the words the description uses. */
  label: string;
  url: string;
  /** False for the one source that is not a government page: the charity's value guide. */
  government: boolean;
}

export const IRS = {
  pub526: 'https://www.irs.gov/publications/p526',
  scheduleA: 'https://www.irs.gov/instructions/i1040sca',
  form8283: 'https://www.irs.gov/forms-pubs/about-form-8283',
  i8283: 'https://www.irs.gov/instructions/i8283',
  pub561: 'https://www.irs.gov/publications/p561',
} as const;

/**
 * Every source, each with what it is the source for. Same list, same order,
 * as the SOURCES section of the store description. Each URL was opened in a
 * browser on 2026-12-14 and shows the figure or rule its label names.
 */
export const SOURCE_LIST: readonly Source[] = [
  {
    label: 'Qualified charities, itemizing on Schedule A, the $250 written acknowledgment, records to keep and the good used condition rule',
    url: IRS.pub526,
    government: true,
  },
  {
    label: 'Form 8283 when noncash gifts total more than $500 (Schedule A, line 12)',
    url: IRS.scheduleA,
    government: true,
  },
  { label: 'What Form 8283 is and who files it', url: IRS.form8283, government: true },
  {
    label:
      'Form 8283 Sections A and B, details for an item over $500, the $5,000 appraisal line, similar items and "thrift shop value"',
    url: IRS.i8283,
    government: true,
  },
  { label: 'How used clothing and household items are valued', url: IRS.pub561, government: true },
  { label: GUIDE.title, url: GUIDE.url, government: false },
];

export const GOVERNMENT_SOURCES = SOURCE_LIST.filter((s) => s.government);
export const OTHER_SOURCES = SOURCE_LIST.filter((s) => !s.government);

/** Every page a rule note in the app links to. All of them must be in SOURCE_LIST. */
export const RULE_URLS: readonly string[] = [...new Set(Object.values(RULES).map((r) => r.url))];

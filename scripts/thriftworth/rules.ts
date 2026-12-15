/**
 * The IRS thresholds this app measures against, as numbers.
 *
 * Each one is cited, verbatim, in `rules/pc10.json`, and `lonexa ship` fetches
 * every source and fails if the quote has gone. These constants are not a
 * second source of truth: `rules.test.ts` reads that file and fails if any of
 * them has drifted from it. They are restated here only because the bundle
 * cannot import a JSON file from outside `src/` without a native-class change
 * to the Babel config, and the arithmetic must be testable in plain node.
 */
import type { Cents } from './money.ts';

export interface RuleRef {
  id: string;
  /** Short enough for a caption under the figure it explains. */
  short: string;
  source: string;
  url: string;
}

export const ACKNOWLEDGMENT_CENTS: Cents = 250_00;
export const FORM_8283_CENTS: Cents = 500_00;
export const ITEM_DETAIL_CENTS: Cents = 500_00;
export const SECTION_B_CENTS: Cents = 5_000_00;

export const RULES = {
  acknowledgment: {
    id: 'acknowledgment-250',
    short: 'A gift of $250 or more needs a written acknowledgment from the charity.',
    source: 'IRS Publication 526',
    url: 'https://www.irs.gov/publications/p526',
  },
  form8283: {
    id: 'form-8283-500',
    short: 'Noncash gifts over $500 in a year mean attaching Form 8283.',
    source: 'Instructions for Schedule A, line 12',
    url: 'https://www.irs.gov/instructions/i1040sca',
  },
  itemDetail: {
    id: 'columns-efg-500',
    short: 'An item over $500 needs when and how you got it, and what it cost.',
    source: 'Instructions for Form 8283, Section A',
    url: 'https://www.irs.gov/instructions/i8283',
  },
  sectionB: {
    id: 'section-b-5000',
    short: 'Over $5,000 for one kind of item means Section B and a qualified appraisal.',
    source: 'Instructions for Form 8283, Section B',
    url: 'https://www.irs.gov/instructions/i8283',
  },
  similarItems: {
    id: 'similar-items',
    short: 'Similar items, such as all clothing, are added together.',
    source: 'Instructions for Form 8283',
    url: 'https://www.irs.gov/instructions/i8283',
  },
  goodCondition: {
    id: 'good-used-condition',
    short: 'Clothing and household items must be in good used condition or better.',
    source: 'Instructions for Form 8283',
    url: 'https://www.irs.gov/instructions/i8283',
  },
  method: {
    id: 'method-thrift-shop',
    short: '"Thrift shop value" is the IRS example method for clothing and household items.',
    source: 'Instructions for Form 8283, column (i)',
    url: 'https://www.irs.gov/instructions/i8283',
  },
} as const satisfies Record<string, RuleRef>;

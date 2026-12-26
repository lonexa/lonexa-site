// The app's src/domain/rules.ts with type annotations stripped by
// scripts/daycare-dollars-fsa-vs-credit.mjs. Do not edit.
/**
 * Every number this app applies, with where it comes from.
 *
 * These are the 2026 rules after Public Law 119-21 (the 2025 tax law). The
 * same figures, with verbatim quotes that `lonexa ship` checks against the
 * source pages, are in `rules/sc12.json`. The app states a rule and cites it;
 * it never says a claim "will be approved" or that a return is right.
 */

export const RULES_CHECKED = '2026-12-14';









/**
 * The official pages every rule comes from, all on .gov. Each was opened in a
 * browser on RULES_CHECKED and shows the figure or rule it is cited for.
 */
export const SOURCE_URLS = {
  /** IRS Publication 15-B (2026): the $7,500 / $3,750 limit, W-2 box 10, the part over the limit is wages. */
  pub15b: 'https://www.irs.gov/publications/p15b',
  /** IRS Working Families Tax Cuts page, Section 70405: credit up to 50% from 2026, caps unchanged, what care counts. */
  irsCreditChanges: 'https://www.irs.gov/newsroom/working-families-tax-cuts',
  /** Public Law 119-21 on govinfo.gov, sections 70404 (FSA limit) and 70405 (credit rate steps). */
  law: 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm',
  /** IRS Publication 503: qualifying child under 13, what care counts, tax-free FSA money lowers the credit caps, earned income limit, joint return. */
  pub503: 'https://www.irs.gov/publications/p503',
  /** Instructions for Form 2441: provider name, address and identifying number; box 10; Part III. */
  form2441: 'https://www.irs.gov/instructions/i2441',
  /** IRS Notice 2005-42 in Internal Revenue Bulletin 2005-23: grace period to the 15th day of the third month. */
  gracePeriod: 'https://www.irs.gov/irb/2005-23_IRB#NOT-2005-42',
  /** Proposed cafeteria plan regulations, Federal Register 6 Aug 2007: care must be provided before it is reimbursed; no uniform coverage for dependent care FSAs. */
  cafeteriaRegs: 'https://www.govinfo.gov/content/pkg/FR-2007-08-06/html/E7-14827.htm',
}         ;

/**
 * Shown first in the store description and in the app. Google Play's
 * Misleading Claims policy wants any app with government information to say
 * plainly that it doesn't represent a government entity, and to name every
 * source (a sister app was rejected for this on 2026-12-13).
 */
export const DISCLAIMER =
  'Daycare Dollars is not a government app. It has no affiliation with the IRS, the U.S. Treasury or any government agency, or with any FSA administrator or employer. It files nothing for you, and its credit figures are estimates, not tax advice.';

/** Every government source the app uses, with what it is the source for. The store description lists the same lines. */
export const SOURCE_LIST                                   = [
  { label: 'FSA limit of $7,500 from 2026 ($3,750 married filing separately), up from $5,000; how it is taxed; W-2 box 10', url: SOURCE_URLS.pub15b },
  { label: 'Credit of up to 50% from 2026, the $3,000 and $6,000 caps, care that counts', url: SOURCE_URLS.irsCreditChanges },
  { label: 'The 2025 law: FSA limit (sec. 70404), credit income steps (sec. 70405)', url: SOURCE_URLS.law },
  { label: 'Under 13, day vs overnight camp, school tuition, FSA money lowering the credit caps, earned income and joint return rules', url: SOURCE_URLS.pub503 },
  { label: 'Form 2441: provider name, address and taxpayer ID; Part III', url: SOURCE_URLS.form2441 },
  { label: 'Grace period of 2½ months at most', url: SOURCE_URLS.gracePeriod },
  { label: 'FSA pays only for care already provided, with no up-front election', url: SOURCE_URLS.cafeteriaRegs },
];

/** Dependent care FSA (dependent care assistance program) exclusion, 26 U.S.C. §129(a)(2)(A). */
export const FSA_LIMIT_CENTS = 750_000;
export const FSA_LIMIT_MFS_CENTS = 375_000;
/** The limit before 2026 ($5,000 / $2,500), for plan or tax years that started earlier. */
export const FSA_LIMIT_OLD_CENTS = 500_000;
export const FSA_LIMIT_OLD_MFS_CENTS = 250_000;
export const FSA_LIMIT_FIRST_YEAR = 2026;

/** Child and dependent care credit expense caps, 26 U.S.C. §21(c). Unchanged by the 2025 law. */
export const CREDIT_CAP_ONE_CENTS = 300_000;
export const CREDIT_CAP_TWO_CENTS = 600_000;

/** A child counts until their 13th birthday, 26 U.S.C. §21(b)(1)(A). */
export const CHILD_AGE_LIMIT = 13;

/** The credit's applicable percentage for tax years after 2025, 26 U.S.C. §21(a)(2). */
export const RATE = {
  top: 50,
  middle: 35,
  floor: 20,
  firstThreshold: 15_000,
  firstStep: 2_000,
  secondThreshold: { joint: 150_000, other: 75_000 },
  secondStep: { joint: 4_000, other: 2_000 },
}         ;

/** The longest grace period a plan may give to keep incurring care after the plan year, IRS Notice 2005-42. */
export const MAX_GRACE_MONTHS = 2.5;

export const SOURCES           = [
  {
    id: 'fsa-limit',
    label: 'Dependent care FSA limit',
    value: '$7,500 a year ($3,750 if married filing separately), from 2026',
    plain: 'Was $5,000 through 2025. A married couple shares one limit, which is why each spouse filing separately gets half.',
    url: SOURCE_URLS.pub15b,
  },
  {
    id: 'fsa-timing',
    label: 'When the FSA pays',
    value: 'Only for care that has already happened',
    plain: 'Unlike a health FSA, a dependent care FSA doesn’t have to make the whole election available up front, so a plan can pay back only what has come out of your paychecks so far.',
    url: SOURCE_URLS.cafeteriaRegs,
  },
  {
    id: 'credit-caps',
    label: 'Child and dependent care credit: expense caps',
    value: '$3,000 for one child, $6,000 for two or more',
    plain: 'Every tax-free dollar from a dependent care FSA lowers this cap by a dollar. FSA money that ends up taxed doesn’t. Once the tax-free part reaches the cap, there is nothing left for the credit.',
    url: SOURCE_URLS.pub503,
  },
  {
    id: 'credit-rate',
    label: 'Child and dependent care credit: rate',
    value: '50% of the expenses, down 1 point per $2,000 of income over $15,000 (not below 35%), then down 1 point per $2,000 over $75,000 ($4,000 over $150,000 on a joint return), not below 20%',
    plain: 'Most two-earner families land at 35% (joint income over $43,000 up to $150,000) or between 35% and 20% above that.',
    url: SOURCE_URLS.law,
  },
  {
    id: 'under-13',
    label: 'Which children count',
    value: 'Under 13 when the care happens (or a dependent who cannot care for themselves)',
    plain: 'Care after the 13th birthday does not count.',
    url: SOURCE_URLS.pub503,
  },
  {
    id: 'what-counts',
    label: 'What care counts',
    value: 'Care so you (and your spouse) can work or look for work',
    plain: 'Daycare, preschool, before- and after-school care and day camps count. Overnight camps, kindergarten and school tuition, summer school and tutoring do not, and neither does a sitter for a night out.',
    url: SOURCE_URLS.pub503,
  },
  {
    id: 'grace',
    label: 'Grace period',
    value: 'Up to 2½ months after the plan year, if your plan offers one',
    plain: 'Care in the grace period can still be paid from last year’s money. The claim deadline is separate and set by your plan.',
    url: SOURCE_URLS.gracePeriod,
  },
  {
    id: 'form-2441',
    label: 'What the tax return asks for',
    value: 'Form 2441: each care provider’s name, address, taxpayer ID and amount paid; the FSA total from W-2 box 10',
    plain: 'Ask each provider for their EIN (or SSN for an individual) when you start, not in April.',
    url: SOURCE_URLS.form2441,
  },
];

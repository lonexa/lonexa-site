/**
 * Every government figure and rule Nanny Payday applies, with the page it comes
 * from. The Rules screen renders this file and the Play description ends with
 * the same SOURCE_LIST (`sources.test.ts` keeps them in step).
 *
 * Each URL was opened on RULES_CHECKED_ON and read for the figure it backs.
 * A new year is one more row in TAX_YEARS.
 */
export const RULES_CHECKED_ON = '2026-12-28';

export const SOURCES = {
  pub926: 'https://www.irs.gov/publications/p926',
  scheduleH: 'https://www.irs.gov/instructions/i1040sh',
  w2: 'https://www.irs.gov/instructions/iw2w3',
  tc756: 'https://www.irs.gov/taxtopics/tc756',
  overtime: 'https://www.dol.gov/agencies/whd/fact-sheets/23-flsa-overtime-pay',
  liveIn: 'https://www.dol.gov/agencies/whd/fact-sheets/79b-flsa-live-in-domestic-workers',
} as const;

export interface TaxYear {
  year: number;
  /** The page that shows this year's limits. The IRS keeps one year per page: Publication 926
   *  moves to the new year in December, while the Schedule H instructions still hold the old one. */
  page: string;
  /** Social security stops at this much pay in a year. Cents. */
  ssBase: number;
  /** Cash wages to one person in a year at which social security and Medicare start. Cents. */
  ficaThreshold: number;
  /** When the year's estimated tax instalments are due, and the last payday each one covers. */
  instalments: { through: string; due: string }[];
  w2Due: string;
  scheduleHDue: string;
}

export const TAX_YEARS: Record<number, TaxYear> = {
  2026: {
    year: 2026,
    page: SOURCES.scheduleH,
    ssBase: 18_450_000,
    ficaThreshold: 300_000,
    instalments: [
      { through: '2026-03-31', due: '2026-04-15' },
      { through: '2026-05-31', due: '2026-06-15' },
      { through: '2026-08-31', due: '2026-09-15' },
      { through: '2026-12-31', due: '2027-01-15' },
    ],
    w2Due: '2027-02-01',
    scheduleHDue: '2027-04-15',
  },
  2027: {
    year: 2027,
    page: SOURCES.pub926,
    ssBase: 19_230_000,
    ficaThreshold: 310_000,
    instalments: [
      { through: '2027-03-31', due: '2027-04-15' },
      { through: '2027-05-31', due: '2027-06-15' },
      { through: '2027-08-31', due: '2027-09-15' },
      { through: '2027-12-31', due: '2028-01-18' },
    ],
    w2Due: '2028-01-31',
    scheduleHDue: '2028-04-18',
  },
};
export const FIRST_YEAR = 2026;
export const LAST_YEAR = 2027;

/** The year's own figures, or null: the app never works a year out on another year's numbers. */
export const taxYear = (year: number): TaxYear | null => TAX_YEARS[year] ?? null;

/** Tenths of a percent or finer are kept as whole-number fractions, so cents never drift. */
export const SS_PER_100K = 6_200;
export const MEDICARE_PER_100K = 1_450;
export const FUTA_FULL_PER_100K = 6_000;
export const FUTA_NET_PER_100K = 600;
export const FUTA_WAGE_CAP = 700_000;
export const FUTA_QUARTER_TEST = 100_000;
/** Above this, a 0.9% tax applies that this app does not work out. It says so instead. */
export const ADDITIONAL_MEDICARE_FROM = 20_000_000;
export const WORKWEEK_MINUTES = 40 * 60;

export const DISCLAIMER =
  'Nanny Payday is not a government app. It is not affiliated with, endorsed by or acting for the Internal Revenue Service (IRS), the Department of Labor or any government agency. It is a calculator, not tax or legal advice.';

/** Every government source the app uses. The store description lists exactly these. */
export const SOURCE_LIST: { label: string; url: string }[] = [
  { label: 'Household employer rates, who is exempt, 2027 limits and due dates (IRS Publication 926)', url: SOURCES.pub926 },
  { label: 'Schedule H line by line, 2026 limits and due dates', url: SOURCES.scheduleH },
  { label: 'Form W-2 boxes, code TT and due dates', url: SOURCES.w2 },
  { label: 'Employment taxes for household employees (IRS Topic 756)', url: SOURCES.tc756 },
  { label: 'Overtime after 40 hours in a workweek (Department of Labor)', url: SOURCES.overtime },
  { label: 'Live-in workers and overtime (Department of Labor)', url: SOURCES.liveIn },
];

export const RULES: { title: string; body: string; sources: string[] }[] = [
  {
    title: 'When social security and Medicare start',
    body: 'At $3,000 in cash wages to one person in 2026, or $3,100 in 2027. Once you reach it, tax is due on everything paid that year, back to the first dollar. Below it, none is due.',
    sources: [SOURCES.scheduleH, SOURCES.pub926],
  },
  {
    title: 'The rates',
    body: 'Social security is 6.2% from their pay and 6.2% from you. Medicare is 1.45% each. Social security stops at $184,500 of pay in 2026 and $192,300 in 2027. Medicare has no limit.',
    sources: [SOURCES.scheduleH, SOURCES.pub926],
  },
  {
    title: 'If you pay their share too',
    body: 'You may cover their 7.65% yourself instead of taking it out. What you cover counts as pay for income tax, so it is added to box 1 of the W-2. It isn’t added to boxes 3 or 5.',
    sources: [SOURCES.pub926],
  },
  {
    title: 'Started withholding late, or took too much',
    body: 'If you withheld too little, take the rest from a later payment. If you withheld too much, or the year ends under the limit, pay it back.',
    sources: [SOURCES.pub926],
  },
  {
    title: 'Federal unemployment tax (FUTA)',
    body: 'Due if you pay all household employees together $1,000 or more in any calendar quarter of this year or last year. It is 6% of each person’s first $7,000, and comes down to 0.6% when you have paid your state’s unemployment tax in full and on time. It is never taken from their pay.',
    sources: [SOURCES.pub926],
  },
  {
    title: 'States that cut the FUTA credit',
    body: 'For 2026 California is the only credit reduction state, so FUTA costs more there. Choose the 6% setting and finish with Worksheet 2 in the Schedule H instructions.',
    sources: [SOURCES.scheduleH],
  },
  {
    title: 'Family, and workers under 18',
    body: 'Pay to your spouse, your child under 21 or your parent isn’t counted for social security, Medicare or FUTA. Someone under 18 at any time in the year isn’t counted for social security and Medicare unless household work is their main job. Some parents do count: read the exceptions.',
    sources: [SOURCES.pub926],
  },
  {
    title: 'Federal income tax',
    body: 'You only withhold it if they ask and you agree. They give you a Form W-4, and the amount comes from the IRS tables. This app takes out the amount you type.',
    sources: [SOURCES.pub926],
  },
  {
    title: 'Overtime',
    body: 'Time and a half after 40 hours in a workweek. Each 7-day week stands alone: two weeks can’t be averaged, even if you pay every other week. Some states ask for more.',
    sources: [SOURCES.overtime],
  },
  {
    title: 'Live-in workers',
    body: 'Someone who lives in and is employed by the family itself is exempt from federal overtime, but still gets at least minimum wage for every hour. Your state may differ.',
    sources: [SOURCES.liveIn],
  },
  {
    title: 'The overtime figure on the W-2',
    body: 'From 2026, box 12 code TT shows the extra half of time and a half that federal law requires. Only that half goes there, not all the overtime pay.',
    sources: [SOURCES.w2],
  },
  {
    title: 'Paying the IRS',
    body: 'These taxes go on Schedule H with your own tax return. To avoid an underpayment penalty, pay as you go: estimated tax payments, or more withheld from your own paycheck.',
    sources: [SOURCES.tc756],
  },
];

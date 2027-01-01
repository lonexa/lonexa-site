// The app's src/domain/rules.ts with type annotations stripped by
// scripts/work-months-counter.mjs. Do not edit.
/**
 * The dollar amounts, one row per calendar year, every value read from ssa.gov.
 *
 * Money is integer cents. A month is judged by the row for the year the money
 * belongs to (the month it was earned for SSDI, the month it was paid for
 * SSI), never by today's year: a March 2026 paycheck entered in 2027 is still
 * checked against 2026's $1,210 trial-work amount.
 *
 * Update every October when SSA announces the next year's COLA: add a row,
 * cite the fact sheet and the Red Book page, ship it as an OTA in December.
 * A year with no row falls back to the nearest year and the verdict says so.
 */

export const RULES_CHECKED_ON = '2026-12-08';

                            
               
                                                          
                   
                                                 
                   
                                                                     
                        
                                                       
                      
                                                                           
                            
                                                               
                           
                                                              
                          
                                                       
                           
                                                      
                          
                                   
                    
 

export const SOURCES = {
  factSheet2027: 'https://www.ssa.gov/cola/factsheets/2027.html',
  factSheet2026: 'https://www.ssa.gov/cola/factsheets/2026.html',
  factSheet2025: 'https://www.ssa.gov/cola/factsheets/2025.html',
  factSheet2024: 'https://www.ssa.gov/cola/factsheets/2024.html',
  factSheet2023: 'https://www.ssa.gov/cola/factsheets/2023.html',
  redBookTwp: 'https://www.ssa.gov/redbook/eng/twp.htm',
  redBookEpe: 'https://www.ssa.gov/redbook/eng/epe.htm',
  redBookEarnedIncome: 'https://www.ssa.gov/redbook/eng/earned-income-exclusion.htm',
  redBookStudent: 'https://www.ssa.gov/redbook/eng/student-earned-income-exclusion.htm',
  redBookIrwe: 'https://www.ssa.gov/redbook/eng/irwe.htm',
  redBookBlind: 'https://www.ssa.gov/redbook/eng/blindrules.htm',
  redBookSubsidy: 'https://www.ssa.gov/redbook/eng/subsidy-special-condition.htm',
  oactTwp: 'https://www.ssa.gov/oact/cola/twp.html',
  oactSga: 'https://www.ssa.gov/oact/cola/sga.html',
  oactSsi: 'https://www.ssa.gov/oact/cola/SSIamts.html',
  pomsWhenPaid: 'https://secure.ssa.gov/poms.nsf/lnx/0410505005',
  pomsSsiTwoMonths: 'https://secure.ssa.gov/poms.nsf/lnx/0502005001',
  ticketHelp: 'https://choosework.ssa.gov/findhelp',
}         ;

/**
 * Shown in the app and in the Play listing. Google Play's Misleading Claims
 * policy (rejection of 2026-12-13, "Insufficient Sources Provided") requires an
 * app with government information to name every source and say plainly that
 * it is not a government app.
 */
export const DISCLAIMER =
  'Work Months is not a government app. It is not affiliated with, endorsed by or acting for the Social Security Administration (SSA) or any government agency, and it sends nothing to SSA. Every result is an estimate; SSA makes the decision.';

/** Every government source the app uses, each with what it is the source for. Same list as the store description. */
export const SOURCE_LIST                                   = [
  { label: '2027 amounts', url: SOURCES.factSheet2027 },
  { label: '2026 amounts', url: SOURCES.factSheet2026 },
  { label: '2025 amounts', url: SOURCES.factSheet2025 },
  { label: '2024 amounts', url: SOURCES.factSheet2024 },
  { label: '2022 and 2023 amounts', url: SOURCES.factSheet2023 },
  { label: 'Trial work amount for each year; 9 months in a rolling 60', url: SOURCES.oactTwp },
  { label: 'SGA limit for each year, blind and not blind', url: SOURCES.oactSga },
  { label: 'SSI federal payment amount for each year', url: SOURCES.oactSsi },
  { label: 'Trial work period and the 80-hour self-employment rule', url: SOURCES.redBookTwp },
  { label: 'Extended period of eligibility (36 months) and the grace period', url: SOURCES.redBookEpe },
  { label: 'SSI $20 and $65 exclusions, then half of the rest', url: SOURCES.redBookEarnedIncome },
  { label: 'SSI check figured from income two months earlier', url: SOURCES.pomsSsiTwoMonths },
  { label: 'SSDI earnings counted by when the work was done', url: SOURCES.pomsWhenPaid },
  { label: 'Student earned income exclusion', url: SOURCES.redBookStudent },
  { label: 'Impairment-related work expenses (IRWE)', url: SOURCES.redBookIrwe },
  { label: 'Blind work expenses', url: SOURCES.redBookBlind },
  { label: 'Subsidies and special conditions', url: SOURCES.redBookSubsidy },
  { label: 'Free help with working while on benefits (Ticket to Work)', url: SOURCES.ticketHelp },
];

/** Ticket to Work help line, quoted on More. */
export const HELP_LINE = { phone: '1-866-968-7842', url: SOURCES.ticketHelp }         ;

const D = 100; // dollars to cents

const HISTORY = [SOURCES.oactTwp, SOURCES.oactSga, SOURCES.oactSsi];

export const RULES                            = {
  2022: {
    year: 2022,
    twpCents: 970 * D,
    sgaCents: 1350 * D,
    sgaBlindCents: 2260 * D,
    ssiFbrCents: 841 * D,
    ssiFbrCoupleCents: 1261 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2040 * D,
    seieAnnualCents: 8230 * D,
    sources: [SOURCES.factSheet2023, ...HISTORY],
  },
  2023: {
    year: 2023,
    twpCents: 1050 * D,
    sgaCents: 1470 * D,
    sgaBlindCents: 2460 * D,
    ssiFbrCents: 914 * D,
    ssiFbrCoupleCents: 1371 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2220 * D,
    seieAnnualCents: 8950 * D,
    sources: [SOURCES.factSheet2023, ...HISTORY],
  },
  2024: {
    year: 2024,
    twpCents: 1110 * D,
    sgaCents: 1550 * D,
    sgaBlindCents: 2590 * D,
    ssiFbrCents: 943 * D,
    ssiFbrCoupleCents: 1415 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2290 * D,
    seieAnnualCents: 9230 * D,
    sources: [SOURCES.factSheet2024, ...HISTORY],
  },
  2025: {
    year: 2025,
    twpCents: 1160 * D,
    sgaCents: 1620 * D,
    sgaBlindCents: 2700 * D,
    ssiFbrCents: 967 * D,
    ssiFbrCoupleCents: 1450 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2350 * D,
    seieAnnualCents: 9460 * D,
    sources: [SOURCES.factSheet2025, ...HISTORY],
  },
  2026: {
    year: 2026,
    twpCents: 1210 * D,
    sgaCents: 1690 * D,
    sgaBlindCents: 2830 * D,
    ssiFbrCents: 994 * D,
    ssiFbrCoupleCents: 1491 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2410 * D,
    seieAnnualCents: 9730 * D,
    sources: [SOURCES.factSheet2026, ...HISTORY],
  },
  2027: {
    year: 2027,
    twpCents: 1270 * D,
    sgaCents: 1770 * D,
    sgaBlindCents: 2950 * D,
    ssiFbrCents: 1029 * D,
    ssiFbrCoupleCents: 1544 * D,
    generalExclCents: 20 * D,
    earnedExclCents: 65 * D,
    seieMonthlyCents: 2500 * D,
    seieAnnualCents: 10080 * D,
    sources: [SOURCES.factSheet2027, SOURCES.redBookTwp, SOURCES.redBookStudent, ...HISTORY],
  },
};

export const RULE_YEARS = Object.keys(RULES)
  .map(Number)
  .sort((a, b) => a - b);

                              
                   
                                                                                   
                    
 

/** The row for a year, or the nearest year's with `stand_in: true`. */
export function rulesFor(year        )              {
  const exact = RULES[year];
  if (exact) return { rules: exact, stand_in: false };
  const first = RULE_YEARS[0] ;
  const last = RULE_YEARS[RULE_YEARS.length - 1] ;
  return { rules: RULES[year < first ? first : last] , stand_in: true };
}

/** More than this many hours of self-employment in a month also makes it a trial work month. */
export const TWP_SELF_EMPLOYED_HOURS = 80;
/** Trial work months available, inside any rolling window of this many months. */
export const TWP_MONTHS = 9;
export const TWP_WINDOW_MONTHS = 60;
/** Months in the re-entitlement part of the extended period of eligibility. */
export const EPE_MONTHS = 36;
/** The month benefits cease plus the next 2 are still paid. */
export const GRACE_MONTHS = 3;
/** SSI pays on income from 2 months before (retrospective monthly accounting). */
export const SSI_BUDGET_LAG_MONTHS = 2;

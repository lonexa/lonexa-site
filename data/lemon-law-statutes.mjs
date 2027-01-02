/**
 * What /repair-count/lemon-law-by-state/ adds to the app's table, scripts/repair-count/states.ts.
 *
 * That table holds the numbers the app shows, some read from an attorney general's page.
 * This file points those rows at the law itself, corrects a time limit where the law is
 * narrower than the summary, and adds the states the app has no number for.
 * Each law was opened and its presumption read on CHECKED.
 *
 * `plusFinal`: the count itself ends with one more try by the maker ('all', or only for a dangerous defect).
 * `starts`: what has to fall inside `firstWithin` when it isn't the first visit.
 * `warrantyDays`: how many of the days have to fall inside the maker's warranty.
 */
export const CHECKED = '2027-01-02';

const OR_WARRANTY = { warranty: true };

/** Merged over the app's row with the same code. */
export const CHANGES = {
  AR: { plusFinal: 'all' },
  CA: { cite: 'Cal. Civ. Code 1793.22', url: 'https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1793.22.' },
  CO: { cite: 'C.R.S. 42-10-103', url: 'https://leg.colorado.gov/sites/default/files/images/olls/crs2024-title-42.pdf' },
  // (f): "within the express warranty term or during the period of one year ... whichever period ends first".
  CT: { cite: 'Conn. Gen. Stat. 42-179', url: 'https://www.cga.ct.gov/current/pub/chap_743b.htm',
    safety: { attempts: 2, what: 'danger', span: { months: 12, miles: null, ...OR_WARRANTY } } },
  FL: { plusFinal: 'all', cite: 'Fla. Stat. 681.104', url: 'https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0600-0699/0681/0681.html' },
  GA: { cite: 'O.C.G.A. 10-1-784', url: 'https://consumer.georgia.gov/resolve-your-dispute/georgia-lemon-law/georgia-lemon-law' },
  IA: { plusFinal: 'all', note: 'If you reported the defect before the warranty ended and it still isn’t fixed, the limit stretches to 24 months or 24,000 miles, whichever comes first.' },
  IL: { cite: '815 ILCS 380/3', url: 'https://www.ilga.gov/documents/legislation/ilcs/documents/081503800K3.htm' },
  MD: { cite: 'Md. Code, Com. Law 14-1502', url: 'https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gcl&section=14-1502' },
  MI: { starts: 'defect reported' },
  NC: { starts: 'defect appears' },
  NY: { cite: 'N.Y. Gen. Bus. Law 198-a', url: 'https://www.nysenate.gov/legislation/laws/GBS/198-A' },
  OR: { plusFinal: 'danger' },
  PA: { starts: 'defect appears' },
  SC: { starts: 'defect appears' },
  SD: { plusFinal: 'all' },
  // "before the earlier of: (A) the date the express warranty expires; or (B) 24 months or 24,000 miles".
  TX: { cite: 'Tex. Occ. Code 2301.605', url: 'https://statutes.capitol.texas.gov/Docs/OC/htm/OC.2301.htm',
    span: { months: 24, miles: 24000, ...OR_WARRANTY } },
  WA: { warrantyDays: 15 },
  UT: { url: 'https://le.utah.gov/xcode/Title13/Chapter20/13-20-S5.html' },
  TN: { span: { months: 12, miles: null, ...OR_WARRANTY }, partly: true,
    note: 'The 3 repairs and 30 days are from the Attorney General’s guide. We found no copy of Tennessee’s code on a state website, so the time limit is from FindLaw’s copy of Tenn. Code 55-24-101, dated January 2024.',
    copy: { cite: 'Tenn. Code 55-24-101, FindLaw’s copy', url: 'https://codes.findlaw.com/tn/title-55-motor-and-other-vehicles/tn-code-sect-55-24-101/' } },
};

/** States the app shows no number for. */
export const ADDED = [
  { code: 'AL', name: 'Alabama', attempts: 3, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 }, firstWithin: { months: 12, miles: 12000 }, finalTry: true, plusFinal: 'all',
    notice: 'The manufacturer gets a final try after the third attempt. Before going to court, write to it by certified mail and ask it to fix the defect.',
    cite: 'Ala. Code 8-20A-2', url: 'https://alison.legislature.state.al.us/code-of-alabama?section=8-20A-2' },
  { code: 'AK', name: 'Alaska', attempts: 3, days: 30, dayKind: 'business', span: { months: 12, miles: null, ...OR_WARRANTY }, finalTry: true,
    notice: 'To claim a refund or replacement, write to the manufacturer and its dealer by certified mail no later than 60 days after the year or the warranty ends. The manufacturer then has 30 days for a final try.',
    cite: 'Alaska Stat. 45.45.320', url: 'https://www.akleg.gov/basis/statutes.asp#45.45.320' },
  { code: 'NJ', name: 'New Jersey', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 20, dayKind: 'calendar', span: { months: 24, miles: 24000 }, finalTry: true,
    notice: 'Write to the manufacturer by certified mail, return receipt requested. It then has one chance to fix the defect, within 10 calendar days.',
    cite: 'N.J.S.A. 56:12-33', url: 'https://pub.njleg.gov/bills/2014/PL15/271_.HTM' },
  { code: 'NM', name: 'New Mexico', attempts: 4, days: 30, dayKind: 'business', span: { months: 12, miles: null, ...OR_WARRANTY }, unofficial: true,
    notice: 'Write to the manufacturer directly and give it a chance to cure the defect.',
    note: 'We couldn’t open New Mexico’s official code. These numbers are from FindLaw’s copy, dated January 2024.',
    cite: 'N.M. Stat. 57-16A-3, FindLaw’s copy', url: 'https://codes.findlaw.com/nm/chapter-57-trade-practices-and-regulations/nm-st-sect-57-16a-3/' },
];

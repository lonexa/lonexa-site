// The app's src/domain/rules.ts with type annotations stripped by
// scripts/trainee-hours-fieldwork-log.mjs. Do not edit.
/**
 * The BACB's BCBA fieldwork rules, as data. One row per rule set and fieldwork
 * type. Nothing else in the app may hold a threshold.
 *
 * Every value carries the URL it was read from, checked 2026-12-18. A value
 * that could not be confirmed on an official bacb.com page is `null` with a
 * TODO, and `null` is never used in a pass/fail check: an unconfirmed rule is
 * shown as "not checked", never as a failure and never as a pass.
 *
 * Sources (all official BACB documents):
 *  - HANDBOOK   https://www.bacb.com/bcba-handbook
 *               (resolves to BCBAHandbook_261109-a.pdf, "Updated 11/2026"; pp. 14-23 are the 2022 fieldwork rules)
 *  - REQ_2027   https://www.bacb.com/bcba-2027-requirements
 *               (resolves to 2027-BCBA-Requirements_260127-a.pdf, "Updated 02/2026", p. 2)
 *  - TRANSITION https://www.bacb.com/BCBA-2027-transition-resource
 *               (resolves to BCBA-2027-Requirements-Transition-260130-a.pdf, "Updated 01/2026", p. 3)
 *  - MFVF_2022  https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2022 (Version 08/2023)
 *  - MFVF_2027  https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2027 (Version 06/2026)
 *  - NEWS_2022  https://www.bacb.com/wp-content/Mar2022_Newsletter/
 *               (March 2022 newsletter, "Introducing the 2027 BCBA and BCaBA Requirements", pp. 4-5. Its cover note
 *               says some items were superseded: implementation dates, accreditation, coursework and continuing
 *               education. Fieldwork is not on that list, and REQ_2027 p.1 names this newsletter as a source.)
 *  - DOC_FAQ    https://www.bacb.com/documenting-fieldwork-helpful-answers-to-your-faqs/
 *               (BACB blog: "Updated April 2026, this blog is based on the 2027 requirements")
 *
 * The BACB, not this app, decides whether hours count. The app states the rule
 * and its source; it never says "you are compliant".
 */

export const SOURCES = {
  handbook: 'https://www.bacb.com/bcba-handbook',
  req2027: 'https://www.bacb.com/bcba-2027-requirements',
  transition: 'https://www.bacb.com/BCBA-2027-transition-resource',
  mfvf2022: 'https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2022',
  mfvf2027: 'https://www.bacb.com/wp-content/BACB-Monthly-Fieldwork-Verification-Form-Individual-2027',
  newsletter2022: 'https://www.bacb.com/wp-content/Mar2022_Newsletter/',
  documentingFaq: 'https://www.bacb.com/documenting-fieldwork-helpful-answers-to-your-faqs/',
}         ;

export const RULES_CHECKED_ON = '2026-12-18';

                                        
                                                          

                                 
                     
                      
                                                 
                     
                                                                                
                          
                                                       
                          
                                                                                           
                              
                                                                                                                    
                             
                                                                                                                           
                                 
                                                                                                        
                                       
                                                                                               
                           
                                                                                                    
                                  
                                                                                
                      
                                                                
                   
 

export const RULES                                                           = {
  '2022': {
    supervised: {
      ruleSet: '2022',
      type: 'supervised',
      totalHours: 2000, // HANDBOOK p.14 "Fieldwork hours required to qualify 2,000"; TRANSITION p.3
      monthMinMinutes: 20 * 60, // HANDBOOK p.16 "no fewer than 20 and no more than 130 hours of fieldwork per calendar month"
      monthMaxMinutes: 130 * 60, // HANDBOOK p.16 (same sentence); TRANSITION p.3 "20–130 hours per month"
      supervisionPermille: 50, // HANDBOOK p.19 "5% (Supervised Fieldwork) ... of their hours supervised ... each calendar month"
      minContacts: 4, // HANDBOOK p.20 "at least four supervisor-trainee contacts each supervisory period for supervised fieldwork"
      minObservations: 1, // HANDBOOK p.20 "At least one supervisor must observe the trainee working with a client ... during each supervisory period"
      minObservationMinutes: null, // 2022 counts observations, not minutes (TRANSITION p.4 "shift from contact-focused to duration-focused")
      groupMaxPermille: 500, // HANDBOOK p.20 "Group supervision hours may not exceed half of the total supervised hours in each supervisory period"
      unrestrictedMinPermille: 600, // HANDBOOK p.17 "at least 60% ... unrestricted ... must be satisfied across the total accumulated fieldwork hours"
      windowYears: 5, // HANDBOOK p.16 "within five continuous years ... calculated by calendar month"
      formName: '2022 Monthly Fieldwork Verification Form', // MFVF_2022
    },
    concentrated: {
      ruleSet: '2022',
      type: 'concentrated',
      totalHours: 1500, // HANDBOOK p.14 "1,500"; TRANSITION p.3
      monthMinMinutes: 20 * 60, // HANDBOOK p.16
      monthMaxMinutes: 130 * 60, // HANDBOOK p.16; TRANSITION p.3 "20–130 hours per month"
      supervisionPermille: 100, // HANDBOOK p.19 "10% (Concentrated Supervised Fieldwork)"
      minContacts: 6, // HANDBOOK p.20 "six contacts per supervisory period for concentrated supervised fieldwork"
      minObservations: 1, // HANDBOOK p.14 table "Observations with client per supervisory period: 1 observation" (both types)
      minObservationMinutes: null, // count-based in 2022 (TRANSITION p.4)
      groupMaxPermille: 500, // HANDBOOK p.20
      unrestrictedMinPermille: 600, // HANDBOOK p.17
      windowYears: 5, // HANDBOOK p.16
      formName: '2022 Monthly Fieldwork Verification Form', // MFVF_2022
    },
  },
  '2027': {
    supervised: {
      ruleSet: '2027',
      type: 'supervised',
      totalHours: 2000, // REQ_2027 p.2 "Fieldwork hours required to qualify 2,000"; TRANSITION p.3
      monthMinMinutes: 20 * 60, // REQ_2027 p.2 "Minimum of 20 hours—maximum of 160 hours"
      monthMaxMinutes: 160 * 60, // REQ_2027 p.2; TRANSITION p.3 "20–160 hours per month"
      supervisionPermille: 50, // REQ_2027 p.2 "Supervision hours per supervisory period 5% of hours"
      // No minimum (settled 2026-12-18). NEWS_2022 p.4: "The number of contacts with
      // supervisor per supervisory period requirement will be eliminated, as it is
      // duplicative of the supervision per supervisory period requirement". REQ_2027
      // p.2 and HANDBOOK p.26 list no contact row for 2027, and MFVF_2027 dropped the
      // 2022 form's contacts attestation. HANDBOOK p.20's 4/6 is the 2022 rule.
      minContacts: 0,
      minObservations: null, // 2027 is duration-based (TRANSITION p.4)
      minObservationMinutes: 60, // REQ_2027 p.2 "Observations of trainee with client per supervisory period 60 min (cumulative)"
      groupMaxPermille: 500, // REQ_2027 p.2 "At least 50% of supervised hours must be individual (i.e., group supervision may not exceed 50%)"
      unrestrictedMinPermille: 600, // REQ_2027 p.2 "At least 60% of total supervised fieldwork hours must be spent engaged in unrestricted activities"
      windowYears: 5, // TRANSITION p.2 "Ensuring that all qualifying hours are accrued within five years"
      formName: '2027 Monthly Fieldwork Verification Form', // MFVF_2027
    },
    concentrated: {
      ruleSet: '2027',
      type: 'concentrated',
      totalHours: 1500, // REQ_2027 p.2 "1,500"
      monthMinMinutes: 20 * 60, // REQ_2027 p.2
      monthMaxMinutes: 160 * 60, // REQ_2027 p.2
      supervisionPermille: 75, // REQ_2027 p.2 "7.5% of hours"; TRANSITION p.3 "Supervision: 7.5%"
      minContacts: 0, // NEWS_2022 p.4: eliminated for 2027; see the supervised 2027 row
      minObservations: null, // duration-based (TRANSITION p.4)
      minObservationMinutes: 90, // REQ_2027 p.2 "90 min (cumulative)"; TRANSITION p.3 "90 minutes per month"
      groupMaxPermille: 500, // REQ_2027 p.2
      unrestrictedMinPermille: 600, // REQ_2027 p.2
      windowYears: 5, // TRANSITION p.2
      formName: '2027 Monthly Fieldwork Verification Form', // MFVF_2027
    },
  },
};

/**
 * Hours from a month that misses a 2022 rule are adjusted, not always lost.
 * HANDBOOK p.23 "Adjusting and Documenting Fieldwork Hours When Monthly
 * Requirements Are Not Met": no observation, under 20 h, or a late M-FVF ->
 * no hours; over 130 h -> drop independent hours to 130; too few contacts ->
 * prorate by contacts met; group over individual -> drop group hours; low
 * supervision % -> drop independent hours until the % is met. "Concentrated
 * hours may not be prorated or adjusted."
 *
 * TODO(unconfirmed): the BACB has not published the equivalent table with
 * 2027 figures. Checked 2026-12-18, HANDBOOK "Updated 11/2026" p.23: the table
 * still says 130 h and still prorates by contacts, so it is the 2022 table.
 * DOC_FAQ (2027-based) says supervised hours can be adjusted when a month
 * misses a rule but sends readers to that same table for how. Under 2027 this
 * app counts a month that misses any rule as 0 hours rather than guess.
 * One part IS stated for 2027, in DOC_FAQ: "Concentrated supervised fieldwork
 * cannot be prorated or adjusted", so 0 is the BACB's answer for that type.
 */
export const ADJUSTMENTS_CONFIRMED                             = { '2022': true, '2027': false };

/**
 * Mixed fieldwork types: concentrated hours x 1.33, plus supervised hours,
 * must reach 2,000. 2022: HANDBOOK p.15 "Combining Fieldwork Types to Determine
 * Total Hours". 2027 (settled 2026-12-18): DOC_FAQ, "multiply the sum of the
 * concentrated supervised fieldwork hours by 1.33", then add the supervised
 * hours, "to help him determine if he has met the 2,000-hour requirement". The
 * 2027 Final form also reports concentrated hours "without multiplier": forms
 * always carry the actual hours, never the multiplied total.
 */
export const CONCENTRATED_MULTIPLIER                            = { '2022': 1.33, '2027': 1.33 };

/** The date the 2027 requirements take effect. TRANSITION p.1. */
export const RULES_2027_EFFECTIVE = '2027-01-01';

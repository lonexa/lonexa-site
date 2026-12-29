// The app's src/domain/states.ts with type annotations stripped by
// scripts/repair-count-days.mjs. Do not edit.
/**
 * The lemon-law lines, state by state, each with the official page it was read
 * from and the words on that page that say it.
 *
 * How this table was made (2026-12-18): every `url` was opened and read, and
 * the numbers were copied from the sentence in `quote`. `scripts/check-rules.mjs`
 * opens every page again and fails if a quote is no longer there. A state whose
 * official page could not be opened is in `UNREAD`, with no number at all.
 *
 * What it covers: the presumption for ordinary new cars, trucks and vans. It
 * leaves out motor homes, motorcycles and used-car laws, whose lines differ.
 */

export const RULES_CHECKED_ON = '2026-12-18';

/** A stretch of time and miles counted from delivery. Null = no such limit. */
                       
                        
                       
                                                                                      
                     
                                                                                  
                  
 

/**
 * calendar      every day counts
 * business      Monday to Friday, less federal holidays (the cautious count)
 * business-sat  every day but Sundays and holidays (Indiana defines it so)
 */
                                                               

                            
               
               
                                            
                   
                                                                               
                                                                        
                                              
                 
                             
               
                   
                                                                           
                          
                                                                   
                            
                                                                               
                          
                                                                    
                           
                                                                             
                    
                                                   
                  
                                                                
                     
                                                                                
                                       
                                                                                                                                                          
                        
                                                              
                     
                                                
                
               
              
                                     
                
 

const W12       = { months: 12, miles: null, warranty: true };

export const STATES              = [
  { code: 'AZ', name: 'Arizona', attempts: 4, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000, warranty: true },
    notice: 'Write to the manufacturer directly about the defect and give it a chance to fix it.',
    cite: 'A.R.S. 44-1264', url: 'https://www.azleg.gov/ars/44/01264.htm',
    quote: 'subject to repair four or more times by the manufacturer or its agents or authorized dealers during the shorter of the express warranty term or the period of two years or twenty-four thousand miles' },
  { code: 'AR', name: 'Arkansas', attempts: 3, safety: { attempts: 1, what: 'danger' }, total: 5, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000, later: true }, finalTry: true,
    notice: 'After the third attempt (or the first, for a dangerous defect), write to the manufacturer by certified or registered mail. It then gets a final try.',
    cite: 'Act 297 of 1993, sections 3, 6 and 12', url: 'https://www.arkleg.state.ar.us/Home/FTPDocument?path=%2FACTS%2F1993%2FPublic%2F297.pdf',
    quote: 'nonconformity for a cumulative total of thirty (30) calendar days' },
  { code: 'CA', name: 'California', attempts: 4, safety: { attempts: 2, what: 'danger' }, days: 31, dayKind: 'calendar', span: { months: 18, miles: 18000 },
    notice: 'If the warranty or owner’s manual asks for it, tell the manufacturer about the problem directly.',
    cite: 'Attorney General, Lemon Law', url: 'https://oag.ca.gov/consumers/general/lemon',
    quote: 'The vehicle has been out of service for repair for more than 30 days' },
  { code: 'CO', name: 'Colorado', attempts: 3, safety: { attempts: 2, what: 'danger' }, days: 24, dayKind: 'business', span: { months: 24, miles: 24000 }, finalTry: true,
    notice: 'Mail the manufacturer a written notice of the defect. It then has one chance, ten business days, to fix it.',
    cite: 'Attorney General advisory, Aug 2024', url: 'https://coag.gov/app/uploads/2024/08/Public-Advisory-Lemon-Law-8-6-2024.pdf',
    quote: 'three failed repair attempts of the same defect or after the vehicle has been out of service for repair for 24 or more business days' },
  { code: 'CT', name: 'Connecticut', attempts: 4, safety: { attempts: 2, what: 'danger', span: { months: 12, miles: 24000 } }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 },
    notice: null,
    cite: 'Dept. of Consumer Protection', url: 'https://portal.ct.gov/dcp/knowledge-base/articles/lemon-law/repair-attempts',
    quote: 'out of service for repair at the dealership for a cumulative total of 30 days or more for any number of unrelated problems' },
  { code: 'DE', name: 'Delaware', attempts: 4, days: 31, dayKind: 'calendar', span: W12,
    notice: 'Write to the manufacturer directly about the defect and give it a chance to repair it.',
    cite: '6 Del. C. 5004', url: 'https://delcode.delaware.gov/title6/c050/index.html',
    quote: 'for a cumulative total of more than 30 calendar days since the original delivery of the motor vehicle' },
  { code: 'DC', name: 'District of Columbia', attempts: 4, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 18000 },
    notice: 'Report the defect to the manufacturer or the dealer. Only visits after you report it count.',
    cite: 'D.C. Code 50-502', url: 'https://code.dccouncil.gov/us/dc/council/code/sections/50-502',
    quote: 'if it is safety-related, has been subject to repair 1 or more times' },
  { code: 'FL', name: 'Florida', attempts: 3, days: 30, dayKind: 'calendar', span: { months: 24, miles: null }, finalTry: true,
    notice: 'After three attempts, write to the manufacturer (not the dealer) by certified, registered or express mail. It then gets a final try. Write again once the car has been out of service for 15 days.',
    cite: 'Attorney General, Lemon Law', url: 'https://www.myfloridalegal.com/node/1138',
    quote: 'for a cumulative total of 30 or more days' },
  { code: 'GA', name: 'Georgia', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 }, finalTry: true,
    notice: 'Once the attempts are used up, give the manufacturer a final opportunity in writing. The 30-day count does not need that final try.',
    cite: 'Dept. of Law, Lemon Law Packet', url: 'https://consumer.georgia.gov/document/business-form/georgia-lemon-law-packet/download',
    quote: 'when it has been out of service by reason of repair for at least a total of 30 days' },
  { code: 'HI', name: 'Hawaii', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'business', span: { months: 24, miles: 24000, warranty: true },
    notice: 'The manufacturer must have your written report of the defect and a reasonable chance to repair it.',
    cite: 'HRS 481I-3', url: 'https://data.capitol.hawaii.gov/hrscurrent/Vol11_Ch0476-0490/HRS0481I/HRS_0481I-0003.htm',
    quote: 'for a cumulative total of thirty or more business days during the lemon law rights period' },
  { code: 'ID', name: 'Idaho', attempts: 4, safety: { attempts: 1, what: 'brakes' }, days: 30, dayKind: 'business', span: { months: 24, miles: 24000, warranty: true },
    notice: 'Write to the manufacturer or the dealer at least once. The manufacturer must have had a chance to repair the car itself.',
    cite: 'Idaho Code 48-903', url: 'https://legislature.idaho.gov/statutesrules/idstat/Title48/T48CH9/SECT48-903/',
    quote: 'for a cumulative total of thirty (30) or more business days during the term or during the period' },
  { code: 'IL', name: 'Illinois', attempts: 4, days: 30, dayKind: 'business', span: { months: 12, miles: 12000 },
    notice: 'Contact the manufacturer’s representative named in your owner’s manual. A claim can’t be started through the dealer.',
    cite: 'Attorney General, Lemon Law', url: 'https://illinoisattorneygeneral.gov/Page-Attachments/LemonLawEnglish.pdf',
    quote: 'be out of service for a total of 30 or more business days' },
  { code: 'IN', name: 'Indiana', attempts: 4, days: 30, dayKind: 'business-sat', span: { months: 18, miles: 18000 },
    notice: 'If the warranty or owner’s manual says written notice is required, notify the manufacturer of your claim first.',
    cite: 'IC 24-5-13-15', url: 'https://iga.in.gov/ic/2025/Title_24/Article_5/Chapter_13.pdf',
    quote: 'for a cumulative total of at least thirty (30) business days, and the nonconformity continues to exist' },
  { code: 'IA', name: 'Iowa', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000, warranty: true }, finalTry: true,
    notice: 'After three attempts (one for a dangerous defect), or 20 days out of service, write to the manufacturer by certified or registered mail or overnight service. It then gets a final try.',
    cite: 'Iowa Code 322G.4', url: 'https://www.legis.iowa.gov/docs/code/322G.pdf',
    quote: 'for a cumulative total of thirty or more days, exclusive of down time for routine maintenance' },
  { code: 'KS', name: 'Kansas', attempts: 4, total: 10, days: 30, dayKind: 'calendar', span: W12,
    notice: 'The manufacturer must have actual notice of the defect.',
    cite: 'K.S.A. 50-645', url: 'https://ksrevisor.gov/statutes/chapters/ch50/050_006_0045.html',
    quote: 'for a cumulative total of 30 or more calendar days during such term or period' },
  { code: 'KY', name: 'Kentucky', attempts: 4, days: 30, dayKind: 'calendar', daysPerDefect: true, span: { months: 12, miles: 12000 },
    notice: 'Report the defect to the manufacturer in writing.',
    cite: 'KRS 367.842', url: 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=40103',
    quote: 'by reason of repair of the same nonconformity, defect, or condition for a cumulative total of at least thirty (30) calendar days' },
  { code: 'LA', name: 'Louisiana', attempts: 4, days: 45, dayKind: 'calendar', span: W12,
    notice: null,
    cite: 'R.S. 51:1943', url: 'https://www.legis.la.gov/legis/Law.aspx?d=104205',
    quote: 'for a cumulative total of forty-five or more calendar days' },
  { code: 'ME', name: 'Maine', attempts: 3, safety: { attempts: 1, what: 'brakes' }, days: 15, dayKind: 'business', span: { months: 36, miles: 18000, warranty: true }, finalTry: true,
    notice: 'Tell the manufacturer or dealer in writing that you want a refund or replacement. The manufacturer then has seven business days for a final repair.',
    cite: '10 M.R.S. 1163', url: 'https://www.mainelegislature.org/legis/statutes/10/title10sec1163.html',
    quote: 'for a cumulative total of 15 or more business days during that warranty term' },
  { code: 'MD', name: 'Maryland', attempts: 4, safety: { attempts: 1, what: 'brakes' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 18000 },
    notice: 'Write to the manufacturer by certified mail. It has 30 days from then to correct the defect.',
    cite: 'Attorney General, Lemon Law', url: 'https://oag.maryland.gov/i-need-to/Pages/lemon-law.aspx',
    quote: 'Have been driven less than 18,000 miles and been owned less than 24 months' },
  { code: 'MA', name: 'Massachusetts', attempts: 3, days: 15, dayKind: 'business', span: { months: 12, miles: 15000 }, finalTry: true,
    notice: 'The manufacturer gets one more opportunity, up to seven business days, to cure the defect.',
    cite: 'M.G.L. c. 90, 7N 1/2', url: 'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXIV/Chapter90/Section7N1~2',
    quote: 'for a cumulative total of fifteen or more business days during the term of protection' },
  { code: 'MI', name: 'Michigan', attempts: 4, days: 30, dayKind: 'calendar', span: null, attemptsWithinMonthsOfFirst: 24, firstWithin: W12, daysSpan: W12, finalTry: true,
    notice: 'After the third attempt, or 25 days in the shop, write to the manufacturer by return-receipt mail. It then has five business days at the shop to repair it.',
    cite: 'MCL 257.1403', url: 'https://www.legislature.mi.gov/documents/mcl/pdf/mcl-257-1403.pdf',
    quote: 'for a total of 30 or more days or parts of days during the term of the manufacturer\'s express warranty, or within 1 year' },
  { code: 'MN', name: 'Minnesota', attempts: 4, safety: { attempts: 1, what: 'brakes' }, days: 30, dayKind: 'business', span: { months: 24, miles: null, warranty: true },
    notice: 'Write to the manufacturer or the dealer at least once and give them a chance to fix it.',
    cite: 'Minn. Stat. 325F.665', url: 'https://www.revisor.mn.gov/statutes/cite/325F.665',
    quote: 'for a cumulative total of 30 or more business days during the term or during the period' },
  { code: 'MS', name: 'Mississippi', attempts: 3, days: 15, dayKind: 'business', daysPerDefect: true, span: W12, finalTry: true,
    notice: 'Write to the manufacturer that the defect needs repair. It then has ten working days at the shop to fix it.',
    cite: 'Miss. Code 63-17-159', url: 'https://www.mmvc.ms.gov/sites/mmvc/files/Statutes/WarrantyEnforcementAct.pdf',
    quote: 'for a cumulative total of fifteen (15) or more working days' },
  { code: 'MO', name: 'Missouri', attempts: 4, days: 30, dayKind: 'business', daysPerDefect: true, span: W12, finalTry: true,
    notice: 'Write to the manufacturer that the defect needs repair. It then has ten calendar days at the shop to fix it.',
    cite: 'RSMo 407.571', url: 'https://revisor.mo.gov/main/OneSection.aspx?section=407.571',
    quote: 'for a cumulative total of thirty or more working days, exclusive of down time for routine maintenance' },
  { code: 'MT', name: 'Montana', attempts: 4, days: 30, dayKind: 'business', span: { months: 24, miles: 18000 },
    notice: 'Write to the manufacturer first and give it a chance to cure the defect. The day count runs from that notice.',
    cite: 'MCA 61-4-504', url: 'https://archive.legmt.gov/bills/mca/title_0610/chapter_0040/part_0050/section_0040/0610-0040-0050-0040.html',
    quote: 'for a cumulative total of 30 or more business days during the warranty period after notification' },
  { code: 'NE', name: 'Nebraska', attempts: 4, days: 40, dayKind: 'calendar', span: W12,
    notice: 'Write to the manufacturer directly by certified mail and give it a chance to cure the defect.',
    cite: 'Neb. Rev. Stat. 60-2704', url: 'https://nebraskalegislature.gov/laws/statutes.php?statute=60-2704',
    quote: 'for a cumulative total of forty or more days during such term' },
  { code: 'NV', name: 'Nevada', attempts: 4, days: 30, dayKind: 'calendar', span: W12,
    notice: null,
    cite: 'NRS 597.630', url: 'https://www.leg.state.nv.us/nrs/nrs-597.html',
    quote: 'The motor vehicle is out of service for repairs for a cumulative total of 30 or more calendar days' },
  { code: 'NH', name: 'New Hampshire', attempts: 3, days: 30, dayKind: 'business', span: { months: null, miles: null, warranty: true }, pickupDayFree: true,
    notice: null,
    note: 'The attempts must be at the same dealer and on written repair orders, unless you had good cause to go elsewhere.',
    cite: 'RSA 357-D:3', url: 'https://gc.nh.gov/rsa/html/XXXI/357-D/357-D-3.htm',
    quote: 'for a cumulative total of 30 or more business days during the term of the express warranty' },
  { code: 'NY', name: 'New York', attempts: 4, days: 30, dayKind: 'calendar', span: { months: 24, miles: 18000 },
    notice: 'Report each problem to the manufacturer or the dealer right away. A dealer must pass it on to the manufacturer within seven days.',
    cite: 'Attorney General, New Car Lemon Law Guide', url: 'https://ag.ny.gov/publications/new-car-lemon-law-guide',
    quote: 'You are unable to use your car for a total of at least 30 days while the dealer is fixing it' },
  { code: 'NC', name: 'North Carolina', attempts: 4, days: 20, dayKind: 'business', daysWithinMonths: 12, span: null, firstWithin: { months: 24, miles: 24000 }, daysSpan: { months: null, miles: null, warranty: true },
    notice: 'Write to the manufacturer directly and allow up to 15 calendar days for the repair.',
    cite: 'G.S. 20-351.3 and 20-351.5', url: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/ByArticle/Chapter_20/Article_15A.html',
    quote: 'for a cumulative total of 20 or more business days during any 12-month period of the warranty' },
  { code: 'ND', name: 'North Dakota', attempts: 4, days: 30, dayKind: 'business', span: W12,
    notice: 'Notify the manufacturer directly and give it a chance to cure the defect.',
    cite: 'N.D.C.C. 51-07-19', url: 'https://ndlegis.gov/cencode/t51c07.pdf',
    quote: 'despite having been subject to repair more than three times by the manufacturer' },
  { code: 'OH', name: 'Ohio', attempts: 3, safety: { attempts: 1, what: 'danger' }, total: 8, days: 30, dayKind: 'calendar', span: { months: 12, miles: 18000 },
    notice: null,
    cite: 'ORC 1345.73', url: 'https://codes.ohio.gov/ohio-revised-code/section-1345.73',
    quote: 'The vehicle is out of service by reason of repair for a cumulative total of thirty or more calendar days' },
  { code: 'OK', name: 'Oklahoma', attempts: 4, days: 30, dayKind: 'business', span: W12,
    notice: 'Write to the manufacturer directly and give it a chance to cure the defect.',
    cite: '15 O.S. 901', url: 'https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=66311',
    quote: 'for a cumulative total of thirty (30) business days during such term' },
  { code: 'OR', name: 'Oregon', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 }, finalTry: true,
    notice: 'Write to the manufacturer directly and give it a chance to cure the defect. For a dangerous defect it also gets a final try after the first attempt.',
    cite: 'ORS 646A.406', url: 'https://www.oregonlegislature.gov/bills_laws/ors/ors646a.html',
    quote: 'out of service by reason of repair or correction for a cumulative total of 30 or more calendar days' },
  { code: 'PA', name: 'Pennsylvania', attempts: 3, days: 30, dayKind: 'calendar', span: null, firstWithin: { months: 12, miles: 12000, warranty: true },
    notice: null,
    cite: 'Act 28 of 1984, sections 4 and 6', url: 'https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1984/0/0028..HTM',
    quote: 'the same nonconformity has been subject to repair three times by the manufacturer' },
  { code: 'RI', name: 'Rhode Island', attempts: 4, days: 30, dayKind: 'calendar', span: { months: 12, miles: 15000 }, finalTry: true,
    notice: 'The manufacturer gets one more opportunity, up to seven calendar days, to cure the defect.',
    cite: 'R.I. Gen. Laws 31-5.2-5', url: 'https://webserver.rilegislature.gov/Statutes/TITLE31/31-5.2/31-5.2-5.htm',
    quote: 'for a cumulative total of thirty (30) or more calendar days during the term of protection' },
  { code: 'SC', name: 'South Carolina', attempts: 3, days: 30, dayKind: 'calendar', span: { months: null, miles: null, warranty: true }, firstWithin: { months: 12, miles: 12000 }, finalTry: true,
    notice: 'If you were told about it when you bought the car, write to the manufacturer by registered, certified or express mail. It then gets a final try of up to ten business days.',
    cite: 'S.C. Code 56-28-30 and 56-28-50', url: 'https://www.scstatehouse.gov/code/t56c028.php',
    quote: 'for a cumulative total of thirty or more calendar days during the express warranty' },
  { code: 'SD', name: 'South Dakota', attempts: 4, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 }, firstWithin: { months: 12, miles: 12000 }, finalTry: true,
    notice: 'The manufacturer gets a final try after the fourth attempt.',
    cite: 'SDCL 32-6D-5', url: 'https://sdlegislature.gov/api/Statutes/32-6D-5.html',
    quote: 'was subject to repair attempts four or more times by the manufacturer, or its authorized dealers' },
  { code: 'TN', name: 'Tennessee', attempts: 3, days: 30, dayKind: 'calendar', span: null,
    notice: 'Write to the manufacturer by certified mail. It then has a chance to fix the car within 10 days.',
    note: 'The state guide counts inside a “term of protection” but doesn’t say how long it is, so every visit is counted here.',
    cite: 'Attorney General, consumer guide', url: 'https://www.tn.gov/content/dam/tn/attorneygeneral/documents/consumer/militaryguide/chapter01.pdf',
    quote: 'cannot fix the vehicle after three attempts or the vehicle is out of service for repairs for a cumulative total of 30 or more days' },
  { code: 'TX', name: 'Texas', attempts: 4, safety: { attempts: 2, what: 'danger' }, days: 30, dayKind: 'calendar', loanerDaysFree: true, span: { months: 24, miles: 24000 },
    notice: 'Write to the manufacturer, preferably by certified mail, and give it at least one chance to cure the defect.',
    cite: 'Dept. of Motor Vehicles, Lemon Law', url: 'https://www.txdmv.gov/motorists/consumer-protection/lemon-law',
    quote: 'Four times for the same defect within the first 24 months or 24,000 miles, whichever comes first' },
  { code: 'UT', name: 'Utah', attempts: 4, days: 30, dayKind: 'business', span: W12,
    notice: null,
    cite: 'Utah Code 13-20-5', url: 'https://le.utah.gov/xcode/Title13/Chapter20/C13-20-S5_1800010118000101.html',
    quote: 'for a cumulative total of 30 or more business days during the warranty term or during the one-year period' },
  { code: 'VT', name: 'Vermont', attempts: 3, days: 30, dayKind: 'calendar', span: null, firstWithin: { months: null, miles: null, warranty: true }, daysSpan: { months: null, miles: null, warranty: true }, pickupDayFree: true,
    notice: null,
    note: 'The attempts must be at the same dealer and on written repair orders, unless you had good cause to go elsewhere.',
    cite: '9 V.S.A. 4172', url: 'https://legislature.vermont.gov/statutes/section/09/115/04172',
    quote: 'for a cumulative total of 30 or more calendar days during the term of the express warranty' },
  { code: 'VA', name: 'Virginia', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 18, miles: null },
    notice: 'Tell the manufacturer in writing that the defect needs repair before you make a claim.',
    cite: 'Va. Code 59.1-207.11 and 59.1-207.13', url: 'https://law.lis.virginia.gov/vacodefull/title59.1/chapter17.3/',
    quote: 'The motor vehicle is out of service due to repair for a cumulative total of 30 calendar days' },
  { code: 'WA', name: 'Washington', attempts: 4, safety: { attempts: 2, what: 'danger' }, days: 30, dayKind: 'calendar', span: { months: 24, miles: 24000 }, firstWithin: { months: null, miles: null, warranty: true },
    notice: 'Send a written request to the manufacturer. It has 40 days to answer it.',
    note: 'At least 15 of the 30 days must fall inside the maker’s written warranty.',
    cite: 'RCW 19.118.021 and 19.118.041', url: 'https://app.leg.wa.gov/rcw/default.aspx?cite=19.118&full=true',
    quote: 'for a cumulative total of thirty calendar days, at least fifteen of them during the period of the applicable manufacturer\'s written warranty' },
  { code: 'WV', name: 'West Virginia', attempts: 3, safety: { attempts: 1, what: 'danger' }, days: 30, dayKind: 'calendar', span: W12,
    notice: 'Write to the manufacturer first and give it at least one chance to cure the defect.',
    cite: 'W. Va. Code 46A-6A-5', url: 'https://code.wvlegislature.gov/46A-6A-5/',
    quote: 'for a cumulative total of thirty or more calendar days during the term or during the one-year period' },
  { code: 'WI', name: 'Wisconsin', attempts: 4, days: 30, dayKind: 'calendar', span: W12,
    notice: 'Send the manufacturer the state’s lemon law form, not just a letter.',
    cite: 'Wis. Stat. 218.0171', url: 'https://docs.legis.wisconsin.gov/statutes/statutes/218/i/0171',
    quote: 'The motor vehicle is out of service for an aggregate of at least 30 days because of warranty nonconformities' },
  { code: 'WY', name: 'Wyoming', attempts: 4, days: 30, dayKind: 'business', span: { months: 12, miles: null },
    notice: 'Write to the manufacturer directly and give it a reasonable chance to cure the defect.',
    cite: 'W.S. 40-17-101', url: 'https://wyoleg.gov/statutes/compress/title40.pdf',
    quote: 'subject to repair more than three (3) times by the manufacturer, its agents or its authorized dealers' },
];

/** States whose official page could not be opened and read. No number is shown for these. */
export const UNREAD                                                = [
  { code: 'AL', name: 'Alabama', who: 'the Alabama Attorney General’s consumer office' },
  { code: 'AK', name: 'Alaska', who: 'the Alaska Department of Law’s consumer unit' },
  { code: 'NJ', name: 'New Jersey', who: 'the New Jersey Division of Consumer Affairs, Lemon Law Unit' },
  { code: 'NM', name: 'New Mexico', who: 'the New Mexico Department of Justice' },
];

const BY_CODE = new Map(STATES.map((s) => [s.code, s]));

export function ruleFor(code                           )                   {
  return (code && BY_CODE.get(code)) || null;
}

export function stateName(code        )         {
  return BY_CODE.get(code)?.name ?? UNREAD.find((u) => u.code === code)?.name ?? code;
}

/** Every state and DC, alphabetical, for the picker. */
export const ALL_STATES                                                  = [
  ...STATES.map((s) => ({ code: s.code, name: s.name, read: true })),
  ...UNREAD.map((s) => ({ code: s.code, name: s.name, read: false })),
].sort((a, b) => a.name.localeCompare(b.name));

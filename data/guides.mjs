/**
 * What /guides/ lists, by topic. Built by scripts/guides-page.mjs on every `node build.mjs`.
 *
 * Add a line here for each new guide or calculator: [path, link text, one plain sentence].
 * The build prints any indexable guide this file doesn't cover. `app` is the app the topic
 * belongs to; while that app's `play` setting in build.mjs is 'not live', the topic is left out.
 * A path with no page on disk is left out too, and the build says so.
 */
export const TOPICS = [
  {
    id: 'hot-tubs', heading: 'Hot tubs', app: 'tubkeeper', appName: 'Tubkeeper',
    items: [
      ['/tubkeeper/dose/', 'Hot tub chemical dose chart by gallons', 'How much chlorine, baking soda, pH down, pH up and calcium to add, for tubs from 200 to 700 gallons.'],
      ['/tubkeeper/dose/raise-chlorine-dichlor/', 'How much chlorine granules to add', 'Raise free chlorine with dichlor granules, by tub size.'],
      ['/tubkeeper/dose/chlorine-300-gallon-hot-tub/', 'Chlorine for a 300 gallon hot tub', 'The amounts for one common tub size.'],
      ['/tubkeeper/dose/chlorine-400-gallon-hot-tub/', 'Chlorine for a 400 gallon hot tub', 'The same amounts for a larger tub.'],
      ['/tubkeeper/dose/raise-alkalinity-baking-soda/', 'How much baking soda raises alkalinity', 'Baking soda amounts by tub size and test reading.'],
      ['/tubkeeper/dose/lower-ph-dry-acid/', 'How much pH down to add', 'Dry acid amounts when the pH is too high.'],
      ['/tubkeeper/dose/raise-ph-soda-ash/', 'How much pH up to add', 'Soda ash amounts when the pH is too low.'],
      ['/tubkeeper/dose/raise-calcium-hardness/', 'How much calcium hardness increaser to add', 'For soft water, by tub size.'],
      ['/tubkeeper/bromine-calculator/', 'Hot tub bromine calculator', 'Sodium bromide after a refill, and how to bring a low reading back up.'],
      ['/tubkeeper/how-often-to-change-hot-tub-water/', 'How often to change hot tub water', 'Work out your own date from the gallons and how many people soak.'],
      ['/tubkeeper/best-hot-tub-chemical-app/', 'Hot tub chemical apps compared', 'Six Android apps, what each costs and which are really for pools.'],
    ],
  },
  {
    id: 'donations', heading: 'Donating clothes and household items', app: 'thriftworth', appName: 'Donation Value Guide & Tracker',
    items: [
      ['/thriftworth/value/', 'Goodwill and Salvation Army donation value guide, 2026', 'What each guide prints for common items, and a calculator that adds up your list.'],
      ['/thriftworth/value/jeans/', 'Jeans donation value', 'What each guide prints for a used pair.'],
      ['/thriftworth/value/shoes/', 'Shoes donation value', 'What each guide prints for used shoes.'],
      ['/thriftworth/value/winter-coat/', 'Winter coat donation value', 'What each guide prints for a used coat.'],
      ['/thriftworth/value/books/', 'Books donation value', 'What each guide prints for used books.'],
      ['/thriftworth/value/sofa/', 'Sofa donation value', 'What each guide prints for a used sofa.'],
      ['/thriftworth/bag-of-clothes-donation-value/', 'What a bag of clothes is worth', 'Count the pieces and add up your own bag.'],
      ['/thriftworth/donation-record-sheet/', 'Donation record sheet', 'A one-page log to print blank or type into.'],
      ['/thriftworth/goodwill-donation-receipt/', 'Goodwill donation receipts by state', 'Find your regional Goodwill’s receipt page, and what to do about a lost receipt.'],
      ['/thriftworth/itsdeductible-alternative/', 'ItsDeductible alternatives compared', 'Six replacements since it closed, and which can import your old file.'],
    ],
  },
  {
    id: 'craft-fairs', heading: 'Craft fairs', app: 'booth-log', appName: 'Craft Vendor Sales Tracker',
    items: [
      ['/booth-log/guides/', 'Craft fair profit calculator', 'Was this show worth it? Profit per hour after materials, booth fee and travel.'],
      ['/booth-log/guides/craft-fair-break-even/', 'Craft fair break-even calculator', 'How many items you need to sell to cover the day.'],
      ['/booth-log/craft-fairs/kentucky/', 'Kentucky craft fairs in 2027', 'Dates, booth fees and vendor deadlines, checked on each organizer’s page.'],
      ['/booth-log/how-much-change-for-a-craft-fair/', 'How much change to bring', 'Work out a starting cash box for your prices.'],
      ['/booth-log/best-pos-for-craft-fairs/', 'Card readers for craft fairs compared', 'What Square, PayPal, SumUp and Venmo take from a $20 sale.'],
      ['/booth-log/guides/is-a-craft-fair-worth-it/', 'Is a craft fair worth it?', 'How to decide before you book.'],
      ['/booth-log/guides/how-much-booth-fee-is-too-much/', 'How much booth fee is too much?', 'The most to pay at the sales you expect.'],
      ['/booth-log/guides/craft-fair-profit-per-hour/', 'Craft fair profit per hour', 'Which hours to count, with a worked example.'],
      ['/booth-log/guides/how-much-can-you-make-at-a-craft-fair/', 'How much can you make at a craft fair?', 'What you keep at each level of sales.'],
      ['/booth-log/guides/craft-fair-mileage/', 'Craft show mileage', 'The 2026 IRS rates and what the drive costs you.'],
      ['/booth-log/guides/how-much-inventory-to-bring-to-a-craft-show/', 'How much inventory to bring', 'Plan your stock from the sales you want.'],
      ['/booth-log/guides/how-to-track-sales-at-a-craft-fair/', 'How to track sales at a craft fair', 'Paper, spreadsheet or phone, and what to write down.'],
    ],
  },
  {
    id: 'handmade-prices', heading: 'Pricing handmade items', app: 'maker-cost', appName: 'Craft Cost Pricing Calculator',
    items: [
      ['/maker-cost/crochet-pricing-calculator/', 'Crochet pricing calculator', 'Yarn and hours in, a price out, with three worked examples.'],
      ['/maker-cost/candle-pricing-calculator/', 'Candle pricing calculator', 'What one candle costs you and what to charge, retail and wholesale.'],
      ['/maker-cost/tumbler-pricing-calculator/', 'Tumbler pricing calculator', 'Blank, epoxy, hours and ruined cups in, a price out.'],
      ['/maker-cost/sticker-pricing-calculator/', 'Sticker pricing calculator', 'What is left from one sticker or a pack after postage and fees.'],
      ['/maker-cost/pricing-worksheet/', 'Handmade pricing worksheet', 'One page to print or type into, from materials to what you keep.'],
      ['/maker-cost/etsy-fees-2027/', 'Etsy fees in 2027', 'Every fee in plain words, with three worked examples.'],
      ['/maker-cost/best-craft-pricing-app/', 'Craft pricing apps compared', 'Six Android apps: free limits, ads and prices.'],
    ],
  },
  {
    id: 'swimming', heading: 'Swimming', app: 'cut-chaser', appName: 'Cut Chaser',
    items: [
      ['/cut-chaser/times/', 'USA Swimming motivational times', 'B to AAAA tables for girls and boys, 10 & under to 17–18.'],
      ['/cut-chaser/swim-cut-card/', 'Swim cut card', 'Type a time, see the cut it makes and save a picture.'],
      ['/cut-chaser/swim-time-converter/', 'Swim time converter', 'Estimate a time between yards and meters.'],
      ['/cut-chaser/find-swim-times/', 'How to look up your swimmer’s times', 'Where official times are kept, and how to check a cut.'],
      ['/cut-chaser/times/kentucky/', 'Kentucky swimming state cuts', 'The 2026–2027 state championship qualifying times.'],
      ['/cut-chaser/times/what-is-a-b-time/', 'What is a B time?', 'The first motivational cut, by age group.'],
      ['/cut-chaser/times/how-to-get-a-bb-time/', 'How to get a BB time', 'The BB cuts and how far each is from B.'],
      ['/cut-chaser/times/what-is-an-a-time/', 'What is an A time?', 'The A cuts, and the step after them.'],
      ['/cut-chaser/times/age-up-rules/', 'Age-up rules', 'Which age group counts on meet day.'],
      ['/cut-chaser/times/scy-vs-lcm/', 'SCY and LCM explained', 'Why yards and long course meters have separate cuts.'],
      ['/cut-chaser/meet-mobile-alternative/', 'Meet Mobile alternatives compared', 'What can replace it, and what can’t.'],
    ],
  },
  {
    id: 'lifting', heading: 'Lifting', app: 'steady-increment', appName: 'Steady Increment',
    items: [
      ['/steady-increment/progressive-overload-calculator/', 'Progressive overload calculator', 'What to lift next session, from your last sets.'],
      ['/steady-increment/4-week-progressive-overload-plan/', '4-week progressive overload plan for beginners', 'Two full-body workouts and a log to print, on one sheet.'],
      ['/steady-increment/plate-calculator/', 'Barbell plate calculator', 'Which plates go on each side, from the ones you own.'],
      ['/steady-increment/one-rep-max-calculator/', 'One rep max calculator', 'An estimated max and a table of working weights.'],
      ['/steady-increment/bar-weights/', 'How much a barbell weighs', 'Olympic, EZ curl, trap and other bars, from the makers’ own figures.'],
      ['/steady-increment/smith-machine-bar-weight/', 'Smith machine bar weight', 'By brand and model, and how to weigh one with no label.'],
      ['/steady-increment/progressive-overload-app/', 'A free progressive overload app', 'How Steady Increment picks your next set.'],
      ['/steady-increment/switch/', 'Switch from Alpha Progression, Strong or Hevy', 'Bring your training history with you.'],
      ['/steady-increment/export-alpha-progression/', 'Export your data from Alpha Progression', 'Where the export is, what’s in the file, and how to open it in Excel or Google Sheets.'],
      ['/steady-increment/vs-hevy/', 'Steady Increment and Hevy compared', 'What each does, and when Hevy is the better pick.'],
      ['/steady-increment/vs-alpha-progression/', 'Steady Increment and Alpha Progression compared', 'Price, progression and moving your history.'],
    ],
  },
  {
    id: 'rabbits', heading: 'Rabbits', app: 'rabbitry-calendar', appName: 'Rabbit Breeding & Pedigree',
    items: [
      ['/rabbitry-calendar/rabbit-gestation-calculator/', 'Rabbit gestation calculator', 'Due date, nest box date and a breeding chart to print.'],
      ['/rabbitry-calendar/rabbit-pedigree-template/', 'Rabbit pedigree template and cage cards', 'Three generations on one page, blank or typed in.'],
      ['/rabbitry-calendar/best-rabbit-breeding-app/', 'Rabbit breeding apps compared', 'Seven apps by price, pedigrees and herd limits.'],
    ],
  },
  {
    id: 'vending', heading: 'Vending machines', app: 'tallyvend', appName: 'Vending Machine Profit Tracker',
    items: [
      ['/tallyvend/vending-machine-profit-calculator/', 'Vending machine profit calculator', 'What you keep after product, card fees and the location’s share.'],
      ['/tallyvend/where-to-put-a-vending-machine/', 'Where to put a vending machine', 'Ten kinds of places compared, and how to ask the owner.'],
      ['/tallyvend/vending-machine-contract-template/', 'Vending machine contract template', 'A two-page sample to fill in here, or in Word or PDF.'],
      ['/tallyvend/collection-sheet/', 'Vending machine collection sheet', 'One page for 14 machines: meter, cash, card and refills.'],
      ['/tallyvend/vending-machine-management-software/', 'Vending software for small routes compared', 'Monthly cost, free limits and card readers.'],
    ],
  },
  {
    id: 'daycare', heading: 'Daycare costs and dependent care FSAs', app: 'daycare-dollars', appName: 'Daycare Dollars',
    items: [
      ['/daycare-dollars/fsa-vs-child-care-credit/', 'Dependent care FSA or child care credit?', 'Compare what each saves you in 2026 and 2027.'],
      ['/daycare-dollars/fsa-receipt/', 'Daycare receipt for an FSA claim', 'What it must show, with a template to print.'],
      ['/daycare-dollars/is-daycare-tax-deductible/', 'Is daycare tax deductible?', 'Five questions, and what the credit and a dependent care FSA each cover.'],
      ['/daycare-dollars/provider-statement/', 'Year-end daycare statement', 'A printable form for a provider to give parents.'],
      ['/daycare-dollars/daycare-expenses-turbotax/', 'Where to enter daycare costs in TurboTax', 'Also FreeTaxUSA and TaxAct, and how to check Form 2441.'],
    ],
  },
  {
    id: 'stock-plans', heading: 'Stock plans: ESPP and RSU shares', app: 'vest-ledger', appName: 'ESPP, RSU Tax Basis Calculator',
    items: [
      ['/vest-ledger/espp-rsu-cost-basis-calculator/', 'ESPP and RSU cost basis calculator', 'Compare your 1099-B with the corrected basis and see the Form 8949 line.'],
      ['/vest-ledger/form-3922/', 'Form 3922, box by box', 'Whether you report anything this year, and what to keep.'],
      ['/vest-ledger/espp-rsu-cost-basis-turbotax/', 'Where to enter the basis in tax software', 'TurboTax, FreeTaxUSA and H&R Block.'],
      ['/vest-ledger/adjusted-cost-basis-etrade-fidelity-schwab/', 'Adjusted basis at E*TRADE, Fidelity and Schwab', 'Where each broker shows it, and when not to adjust twice.'],
      ['/vest-ledger/best-rsu-tracker-app/', 'RSU tracker apps compared', 'Five trackers by price, vesting schedules and tax help.'],
    ],
  },
  {
    id: 'disability-work-rules', heading: 'Working while on SSDI or SSI', app: 'work-months', appName: 'Work Months',
    note: 'Lonexa is not a government agency, and these pages are not legal or benefits advice. Each one links the ssa.gov page behind its numbers.',
    items: [
      ['/work-months/ssdi-2027-work-limits/', '2026 and 2027 work limits', 'The SGA, trial work month and SSI earned income amounts, side by side.'],
      ['/work-months/trial-work-month-counter/', 'Trial work month counter', 'Type what you earned and see how many of the nine months you have used.'],
      ['/work-months/trial-work-month-log/', 'Trial work month log', 'A one-page log to print or type into.'],
    ],
  },
  {
    id: 'bcba-hours', heading: 'BCBA fieldwork hours', app: 'trainee-hours', appName: 'Trainee Hours',
    note: 'Not affiliated with the Behavior Analyst Certification Board.',
    items: [
      ['/trainee-hours/bacb-2027-fieldwork-rules/', '2022 and 2027 BACB fieldwork rules', 'The two sets of rules side by side, each cited to bacb.com.'],
      ['/trainee-hours/2027-fieldwork-checker/', '2027 fieldwork checker', 'Type one month and see whether it meets all five monthly rules.'],
      ['/trainee-hours/supervision-percentage-calculator/', 'Supervision percentage calculator', 'Check a month against both sets of rules.'],
      ['/trainee-hours/fieldwork-log/', 'BCBA fieldwork log', 'A free Excel tracker and a one-page monthly log.'],
      ['/trainee-hours/monthly-fieldwork-verification-form/', 'Monthly Fieldwork Verification Form', 'How to fill it in, for the 2022 and 2027 versions.'],
      ['/trainee-hours/best-bcba-fieldwork-tracker/', 'BCBA fieldwork trackers compared', 'What is free, and which handle the 2027 rules.'],
    ],
  },
  {
    id: 'lemon-law', heading: 'Cars that keep going back for repair', app: 'repair-count', appName: 'Lemon Law & Car Repair Tracker',
    note: 'Lonexa is not a government agency, and these pages are not legal advice.',
    items: [
      ['/repair-count/lemon-law-by-state/', 'Lemon law by state', 'How many repairs and days in the shop 46 states and D.C. look for on a new car.'],
      ['/repair-count/dealership-has-had-my-car-for-a-month/', 'Count your car’s days in the shop', 'Add up the days beside your state’s lemon law number.'],
      ['/repair-count/sources/', 'Lemon law numbers by state', 'The official page behind each state’s repair and day counts.'],
    ],
  },
  {
    id: 'nanny-pay', heading: 'Paying a nanny', app: 'nanny-payday', appName: 'Nanny Payday',
    note: 'Lonexa is not a government agency, and these pages are not tax advice.',
    items: [
      ['/nanny-payday/nanny-tax-calculator/', 'Nanny tax calculator', 'Yearly wages, taxes and what to set aside each week, for 2026 and 2027.'],
      ['/nanny-payday/household-employer-w2-checklist/', 'Nanny W-2 and Schedule H checklist', 'Who has to file, the dates and what goes in each box.'],
    ],
  },
];

/**
 * The calculators anyone can put on their own website, as /embed/<name>/.
 *
 * page: where the calculator lives. form: the id of its form. title: what the
 * small version is called. app, pkg: the app it leads to. height: a starting
 * height in pixels; assets/embed-resize.js then fits it to what is inside.
 * also: ids of other parts of the page its script needs.
 */
export const EMBEDS = [
  { page: 'trainee-hours/2027-fieldwork-checker/', form: 'rules-check', title: '2027 BCBA fieldwork checker', topic: 'BCBA fieldwork', app: 'Trainee Hours', pkg: 'ai.lonexa.traineehours', height: 800 },
  { page: 'trainee-hours/supervision-percentage-calculator/', form: 'sup-calc', title: 'BCBA supervision percentage', topic: 'BCBA fieldwork', app: 'Trainee Hours', pkg: 'ai.lonexa.traineehours', height: 560 },
  { page: 'daycare-dollars/fsa-vs-child-care-credit/', form: 'fsa-calc', title: 'Dependent care FSA or child care credit?', topic: 'Daycare costs', app: 'Daycare Dollars', pkg: 'ai.lonexa.daycaredollars', height: 900, also: ['fsa-help'] },
  { page: 'daycare-dollars/fsa-receipt/', form: 'receipt-check', title: 'Will this daycare receipt work?', topic: 'Daycare costs', app: 'Daycare Dollars', pkg: 'ai.lonexa.daycaredollars', height: 760 },
  { page: 'thriftworth/value/', form: 'value-lookup', title: 'Donation value calculator', topic: 'Donations', app: 'Donation Value Guide & Tracker', pkg: 'ai.lonexa.thriftworth', height: 420 },
  { page: 'vest-ledger/espp-rsu-cost-basis-calculator/', form: 'basis-calc', title: 'ESPP and RSU cost basis', topic: 'Stock plans', app: 'ESPP, RSU Tax Basis Calculator', pkg: 'ai.lonexa.vestledger', height: 900 },
  { page: 'work-months/trial-work-month-counter/', form: 'twp-form', title: 'Trial work month counter', topic: 'Working on SSDI', app: 'Work Months', pkg: 'ai.lonexa.workmonths', height: 760 },
  { page: 'steady-increment/progressive-overload-calculator/', form: 'po', title: 'Progressive overload calculator', topic: 'Lifting', app: 'Steady Increment', pkg: 'ai.lonexa.steadyincrement', height: 760 },
  { page: 'steady-increment/one-rep-max-calculator/', form: 'orm', title: 'One rep max calculator', topic: 'Lifting', app: 'Steady Increment', pkg: 'ai.lonexa.steadyincrement', height: 640 },
  { page: 'booth-log/guides/', form: 'calc', title: 'Craft fair profit per hour', topic: 'Craft fairs', app: 'Craft Vendor Sales Tracker', pkg: 'ai.lonexa.boothlog', height: 760 },
  { page: 'maker-cost/candle-pricing-calculator/', form: 'candle-calc', title: 'Candle pricing calculator', topic: 'Handmade prices', app: 'Craft Cost Pricing Calculator', pkg: 'ai.lonexa.makercost', height: 900 },
  { page: 'maker-cost/crochet-pricing-calculator/', form: 'crochet-calc', title: 'Crochet pricing calculator', topic: 'Handmade prices', app: 'Craft Cost Pricing Calculator', pkg: 'ai.lonexa.makercost', height: 800 },
  { page: 'maker-cost/tumbler-pricing-calculator/', form: 'tumbler-calc', title: 'Tumbler pricing calculator', topic: 'Handmade prices', app: 'Craft Cost Pricing Calculator', pkg: 'ai.lonexa.makercost', height: 760 },
  { page: 'maker-cost/sticker-pricing-calculator/', form: 'sticker-calc', title: 'Sticker pricing calculator', topic: 'Handmade prices', app: 'Craft Cost Pricing Calculator', pkg: 'ai.lonexa.makercost', height: 900 },
  { page: 'tubkeeper/bromine-calculator/', form: 'bromine-calc', title: 'Hot tub bromine calculator', topic: 'Hot tubs', app: 'Tubkeeper', pkg: 'ai.lonexa.tubkeeper', height: 560 },
  { page: 'tubkeeper/dose/', form: 'calc', title: 'Hot tub chemical dose', topic: 'Hot tubs', app: 'Tubkeeper', pkg: 'ai.lonexa.tubkeeper', height: 560 },
  { page: 'cut-chaser/swim-cut-card/', form: 'card-form', title: 'Swim cut card', topic: 'Swimming', app: 'Cut Chaser', pkg: 'ai.lonexa.cutchaser', height: 900 },
  { page: 'cut-chaser/swim-time-converter/', form: 'swim-calc', title: 'Swim time converter', topic: 'Swimming', app: 'Cut Chaser', pkg: 'ai.lonexa.cutchaser', height: 480 },
  { page: 'rabbitry-calendar/rabbit-gestation-calculator/', form: 'gestation-calc', also: ['chart'], title: 'Rabbit due date calculator', topic: 'Rabbits', app: 'Rabbit Breeding & Pedigree', pkg: 'ai.lonexa.rabbitrycalendar', height: 640 },
  { page: 'tallyvend/vending-machine-profit-calculator/', form: 'profit-calc', title: 'Vending machine profit', topic: 'Vending machines', app: 'Vending Machine Profit Tracker', pkg: 'ai.lonexa.tallyvend', height: 800 },
  { page: 'repair-count/lemon-law-by-state/', form: 'll-form', also: ['ll-states'], title: 'Lemon law by state', topic: 'Lemon law', app: 'Repair Count', pkg: 'ai.lonexa.repaircount', height: 560 },
];

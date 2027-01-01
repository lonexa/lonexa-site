/**
 * Every file on this site that is a copy of an app's own source code, so the
 * pages work their numbers out exactly as the apps do.
 *
 * Tests compare each copy with the app byte for byte. scripts/sync-app-code.mjs
 * reads this list to bring copies up to date, and its test fails if a compared
 * file is missing here.
 *
 *   repo        the app's repository, checked out beside this one
 *   branch      the branch on origin the copies follow
 *   files       [path in the app, path here]
 *   generators  scripts to run, in order, after a copy changes
 *   builds      browser files made straight from the app, with no copy kept:
 *               the generator exports browserFile(name)
 *   made        [path in the app, path here] of files a copy imports that are
 *               not copied: a generator makes them from a file in `files`
 */
const domain = (dir, ...names) => names.map((n) => [`src/domain/${n}.ts`, `scripts/${dir}/${n}.ts`]);

export const APP_CODE = [
  { repo: 'lonexa-booth-log', branch: 'main', files: domain('booth-log', 'money', 'time', 'ledger', 'types'),
    generators: ['scripts/booth-log-guides.mjs', 'scripts/booth-log-craft-fairs.mjs'] },
  { repo: 'lonexa-cut-chaser', branch: 'main',
    files: [...domain('cut-chaser', 'time', 'age', 'events', 'cuts', 'standards'), ['rules/standards-citations.csv', 'data/cut-chaser/standards-citations.csv']],
    made: [['src/domain/standards.data.ts', 'scripts/cut-chaser/standards.data.ts']],
    generators: ['scripts/cut-chaser-times.mjs', 'scripts/cut-chaser-kentucky.mjs', 'scripts/cut-chaser-converter.mjs', 'scripts/cut-chaser-cut-card.mjs'] },
  { repo: 'lonexa-daycare-dollars', branch: 'main', files: domain('daycare-dollars', 'rules', 'money', 'dates', 'engine'),
    generators: ['scripts/daycare-dollars-fsa-vs-credit.mjs'] },
  { repo: 'lonexa-hanging-weight', branch: 'main', files: domain('hanging-weight', 'numbers', 'shares', 'bill', 'species'),
    generators: ['scripts/hanging-weight-calculator.mjs'] },
  // fees.ts and money.ts import the app's words (English and Portuguese) from ../i18n/.
  { repo: 'lonexa-maker-cost', branch: 'main',
    files: [...domain('maker-cost', 'cost', 'fees', 'money'), ...['index', 'pt'].map((n) => [`src/i18n/${n}.ts`, `scripts/i18n/${n}.ts`])],
    generators: ['scripts/maker-cost-crochet.mjs'] },
  { repo: 'lonexa-nanny-payday', branch: 'main', files: domain('nanny-payday', 'rules', 'numbers', 'pay', 'tax', 'estimate'),
    generators: ['scripts/nanny-payday-calculator.mjs'] },
  { repo: 'lonexa-rabbitry-calendar', branch: 'main', files: domain('rabbitry-calendar', 'dates', 'rules', 'schedule', 'weight', 'pedigreeHtml'),
    generators: ['scripts/rabbitry-calendar-gestation.mjs'] },
  { repo: 'lonexa-repair-count', branch: 'main', files: domain('repair-count', 'dates', 'numbers', 'states', 'engine'),
    generators: ['scripts/repair-count-days.mjs', 'scripts/repair-count-states.mjs'] },
  // The contract's Word file (scripts/tallyvend-contract.mjs) is made from the page's words and needs pandoc, so it
  // isn't run here. Its test still fails if statement.ts changes what the page shows.
  { repo: 'lonexa-tallyvend', branch: 'main', files: domain('tallyvend', 'money', 'ledger', 'statement'),
    generators: ['scripts/tallyvend-profit-calculator.mjs'] },
  { repo: 'lonexa-thriftworth', branch: 'release/1.1.0-production', files: domain('thriftworth', 'sources', 'guide', 'rules', 'money'),
    generators: ['scripts/thriftworth-goodwill-receipts.mjs', 'scripts/thriftworth-values.mjs'] },
  // The downloadable spreadsheet (scripts/trainee-hours-excel.mjs) also reads rules.ts, but making it needs a zip
  // library this site doesn't have, so it isn't run here. Its test still fails if the rules change.
  { repo: 'lonexa-trainee-hours', branch: 'main', files: domain('trainee-hours', 'rules', 'engine'),
    generators: ['scripts/trainee-hours-fieldwork-log.mjs', 'scripts/tool-pages.mjs'] },
  { repo: 'lonexa-tubkeeper', branch: 'main', files: domain('tubkeeper', 'chemistry', 'units', 'ranges', 'schedule'),
    generators: ['scripts/tubkeeper-dose.mjs', 'scripts/tubkeeper-water-change.mjs'] },
  { repo: 'lonexa-vest-ledger', branch: 'main', files: domain('vest-ledger', 'dates', 'units', 'engine', 'engine.test'),
    generators: ['scripts/vest-ledger-basis.mjs'] },
  { repo: 'lonexa-work-months', branch: 'main', files: domain('work-months', 'rules', 'engine'),
    generators: ['scripts/work-months-counter.mjs', 'scripts/tool-pages.mjs'] },
  { repo: 'exerciseapp', branch: 'master', files: [], generators: ['scripts/steady-increment-calculators.mjs'],
    builds: ['types', 'rm', 'plates', 'increments', 'machine', 'autoregulation', 'stall', 'startingWeight', 'progression', 'warmup'].map((n) => ({ from: `mobile/src/engine/${n}.ts`, to: `assets/steady-increment/engine/${n}.js`, by: 'scripts/steady-increment-calculators.mjs', name: n })) },
];

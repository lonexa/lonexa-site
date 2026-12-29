/**
 * The checker on /daycare-dollars/is-daycare-tax-deductible/: five answers in, one of three
 * results out, with the reasons. It works out no amounts. Nothing is sent or stored.
 * The rules are in IRS Publication 503 and the Instructions for Form 2441.
 */

export const QUESTIONS = ['age', 'kind', 'work', 'fsa', 'id'];

export const HEADLINES = {
  yes: 'Likely counts',
  no: 'Likely doesn’t count',
  check: 'Check this first',
};

/** Each answer that settles or changes the result: [result, reason]. An answer that raises no problem is null. */
export const ANSWERS = {
  age: {
    under13: null,
    turned13: ['check', 'Care counts only up to the day before the 13th birthday. Leave out what you paid for care after that.'],
    over13: ['no', 'Care for a child counts only while the child is under 13.'],
    needscare: ['check', 'At 13 or older, care can count only if the person can’t care for themselves and lived with you for more than half the year. For care outside your home, they must also regularly spend at least 8 hours a day in your home.'],
  },
  kind: {
    daycare: null,
    preschool: null,
    kindergarten: ['no', 'Tuition for kindergarten or a higher grade is for education, not care. Before- and after-school care can still count, so check that separately.'],
    afterschool: null,
    daycamp: null,
    overnight: ['no', 'The IRS doesn’t count overnight camp as a work-related expense, even if you work while your child is there.'],
    summerschool: ['no', 'Summer school and tutoring are for education, not care, even if you work during those hours.'],
    sitter: null,
    relative: null,
    closefamily: ['no', 'Payments to your spouse, the child’s other parent, someone you can claim as a dependent, or your own child under 19 don’t count.'],
  },
  work: {
    yes: null,
    looking: ['check', 'Looking for work counts, but you (and your spouse, if filing jointly) also need earned income during the year. If one of you had none, you generally can’t take the credit.'],
    some: ['check', 'You usually count only the days you worked or looked for work. There are exceptions for short absences, and for care you must pay for by the week or month.'],
    student: ['check', 'A full-time student, or a spouse who can’t care for themselves, can be treated as working. That covers only one of you in any month, so check the months.'],
    no: ['no', 'Care counts only if it let you (and your spouse, if married) work or look for work.'],
  },
  fsa: {
    no: null,
    some: ['check', 'Only the part your FSA didn’t pay for can count. Tax-free FSA money also lowers the most care the credit can use, which is $3,000 for one child or $6,000 for two or more.'],
    all: ['no', 'You can’t use the same care for both tax-free FSA money and the credit. You already got a tax break on it, but the FSA still has to be reported on Form 2441.'],
    unsure: ['check', 'Look at box 10 of your W-2. An amount there means you had dependent care benefits, such as an FSA, and they affect what you can claim.'],
  },
  id: {
    yes: null,
    exempt: null,
    no: ['check', 'Ask the caregiver for their name, address and tax ID now. Form 2441 asks for all three, and the credit can be refused without them.'],
    refused: ['check', 'You may still be able to claim it. Enter what you know on Form 2441, write “See Attached Statement” for what’s missing, and attach a note saying you asked and weren’t given it.'],
  },
};

const COUNTS = {
  daycare: 'Daycare for a child under 13 counts when it lets you work. A center that cares for more than six people must also meet state and local rules.',
  preschool: 'Preschool and nursery school are below kindergarten, so the IRS treats the cost as care.',
  afterschool: 'Before- and after-school care can count, even once your child is in kindergarten or above. Leave out tuition and tutoring.',
  daycamp: 'Day camp can count, even one built around a sport or computers.',
  sitter: 'A babysitter or nanny counts for the hours that let you work. A night out doesn’t.',
  relative: 'A relative you pay can count if they aren’t your dependent, your spouse, the child’s other parent, or your own child under 19.',
};

/**
 * answers: { age, kind, work, fsa, id }, each a key of ANSWERS. Returns null until all five are given.
 * Anything that rules the care out wins. Otherwise anything to check wins.
 */
export function check(answers) {
  const found = [];
  for (const q of QUESTIONS) {
    if (!Object.hasOwn(ANSWERS[q], answers[q] ?? '')) return null;
    if (ANSWERS[q][answers[q]]) found.push(ANSWERS[q][answers[q]]);
  }
  for (const result of ['no', 'check']) {
    const reasons = found.filter(([r]) => r === result).map(([, why]) => why);
    if (reasons.length) return { result, reasons };
  }
  return { result: 'yes', reasons: [COUNTS[answers.kind]] };
}

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const update = () => {
    const r = check(Object.fromEntries(QUESTIONS.map((q) => [q, $(`d-${q}`).value])));
    $('d-result').textContent = r ? HEADLINES[r.result] : 'Answer all five to see the result.';
    $('d-result').className = r ? 'result' : '';
    $('d-reasons').replaceChildren(...(r?.reasons ?? []).map((why) => {
      const p = document.createElement('p');
      p.textContent = why;
      return p;
    }));
    $('d-also').hidden = r?.result !== 'yes';
  };
  $('deductible-check').addEventListener('change', update);
  update();
}

/**
 * The calculator on /daycare-dollars/fsa-vs-child-care-credit/. The credit's
 * rate, caps and FSA limits come from the app's own code in domain/. This file
 * adds what the app leaves out: Form 2441 Part III's earned income limit on FSA
 * money, the tax the FSA saves, and the credit's tax liability limit.
 * Nothing is sent or stored.
 */
import { creditEstimate, creditRate, fsaLimitCents } from './domain/engine.js';
import { fmtMoney, parseMoney } from './domain/money.js';

/**
 * Income tax brackets [taxable income from, rate %] and standard deductions, in
 * dollars: Rev. Proc. 2025-32 for 2026 and Rev. Proc. 2026-35 for 2027. Social
 * Security wage base: IRS Publication 15. ctc is the most the Child Tax Credit
 * can be per child, used only to decide when to warn.
 */
export const TAX_YEARS = {
  2026: {
    wageBase: 184_500,
    ctc: 2_200,
    deduction: { mfj: 32_200, hoh: 24_150, single: 16_100, mfs: 16_100 },
    brackets: {
      mfj: [[0, 10], [24_800, 12], [100_800, 22], [211_400, 24], [403_550, 32], [512_450, 35], [768_700, 37]],
      hoh: [[0, 10], [17_700, 12], [67_450, 22], [105_700, 24], [201_750, 32], [256_200, 35], [640_600, 37]],
      single: [[0, 10], [12_400, 12], [50_400, 22], [105_700, 24], [201_775, 32], [256_225, 35], [640_600, 37]],
      mfs: [[0, 10], [12_400, 12], [50_400, 22], [105_700, 24], [201_775, 32], [256_225, 35], [384_350, 37]],
    },
  },
  2027: {
    wageBase: 192_300,
    ctc: 2_300,
    deduction: { mfj: 33_200, hoh: 24_925, single: 16_600, mfs: 16_600 },
    brackets: {
      mfj: [[0, 10], [25_600, 12], [104_050, 22], [218_250, 24], [416_650, 32], [529_100, 35], [793_650, 37]],
      hoh: [[0, 10], [18_250, 12], [69_650, 22], [109_100, 24], [208_300, 32], [264_550, 35], [661_350, 37]],
      single: [[0, 10], [12_800, 12], [52_025, 22], [109_125, 24], [208_325, 32], [264_550, 35], [661_375, 37]],
      mfs: [[0, 10], [12_800, 12], [52_025, 22], [109_125, 24], [208_325, 32], [264_550, 35], [396_825, 37]],
    },
  },
};
/** The employee's share, in percent. The rates are the same in 2026 and 2027. */
export const SOCIAL_SECURITY = 6.2;
export const MEDICARE = 1.45;
const MOST = 1_000_000_000; // cents: $10 million

const pct = (cents, rate) => (cents * rate) / 100;

/** Federal income tax on this much income with the standard deduction, in cents. */
export function incomeTax(year, filing, incomeCents) {
  const t = TAX_YEARS[year];
  const taxable = Math.max(0, incomeCents - t.deduction[filing] * 100);
  const b = t.brackets[filing];
  return b.reduce((sum, [from, rate], i) => {
    const to = b[i + 1] ? b[i + 1][0] * 100 : Infinity;
    return sum + pct(Math.max(0, Math.min(taxable, to) - from * 100), rate);
  }, 0);
}

/** The bracket the last dollar of income falls in: 0 when no tax is owed. */
export function topRate(year, filing, incomeCents) {
  const taxable = incomeCents / 100 - TAX_YEARS[year].deduction[filing];
  return taxable <= 0 ? 0 : TAX_YEARS[year].brackets[filing].filter(([from]) => taxable > from).at(-1)[1];
}

/**
 * One choice: `fsa` cents go into the FSA for the year. Line numbers are Form
 * 2441's (2026). `other` is null when there is no second parent to count.
 */
export function outcome(i, fsa) {
  const { year, filing, kids, income, care, pay, other, rate } = i;
  const t = TAX_YEARS[year];
  const forfeited = Math.max(0, fsa - care); // line 14: money with no care to match
  const received = fsa - forfeited; // line 15
  // Lines 17 to 21, 25: also no more than either parent's earned income after the FSA comes out.
  const excluded = Math.max(0, Math.min(received, pay - fsa, other ?? Infinity, fsaLimitCents(year, filing)));
  const taxed = received - excluded; // line 26: back into income
  const untaxed = fsa - taxed;
  const agi = Math.max(0, income - untaxed);
  const taxOwed = incomeTax(year, filing, agi);
  const incomeTaxSaved = rate == null ? incomeTax(year, filing, income) - taxOwed : pct(untaxed, rate);
  const base = t.wageBase * 100;
  const payrollSaved = pct(Math.min(pay, base) - Math.min(pay - untaxed, base), SOCIAL_SECURITY) + pct(untaxed, MEDICARE);
  const fsaSaving = incomeTaxSaved + payrollSaved - forfeited;
  // Lines 27 to 31 and 3 to 9a, by the app's own code.
  const c = creditEstimate({
    taxYear: year, filing, qualifyingChildren: kids, expensesCents: care, fsaCents: excluded, agiCents: agi,
    lowerEarnedCents: Math.min(pay - untaxed, other ?? Infinity),
  });
  const credit = Math.min(c.creditCents, taxOwed); // lines 10 and 11
  return {
    fsa, forfeited, excluded, taxed, incomeTaxSaved, payrollSaved, fsaSaving, credit, taxOwed,
    total: fsaSaving + credit,
    cap: c.capCents, room: c.roomCents, creditable: c.creditableCents, creditPct: c.ratePct,
    creditCut: c.creditCents > taxOwed,
  };
}

/** Everything the page shows, from the boxes as typed, or { error, field }. */
export function compare(v) {
  const year = Number(v.year);
  const filing = v.filing;
  if (!TAX_YEARS[year]) return { error: 'Pick 2026 or 2027.', field: 'year' };
  if (!TAX_YEARS[year].deduction[filing]) return { error: 'Pick a filing status.', field: 'filing' };
  const married = filing === 'mfj' || filing === 'mfs';
  const read = (field, name, blank) => {
    const s = String(v[field] ?? '').trim();
    if (!s && blank !== undefined) return blank;
    const c = parseMoney(s);
    if (c === null) throw { error: `Type ${name} in dollars, like 7500 or 7,500.`, field };
    if (c > MOST) throw { error: `Check ${name}: this only goes up to $10 million.`, field };
    return c;
  };
  const notes = [];
  let i;
  let typed;
  let most;
  try {
    const income = read('income', filing === 'mfs' ? 'the income on your return' : 'your household income');
    const care = read('care', 'what care costs for the year');
    const pay = read('pay', 'your pay', married ? undefined : income);
    const other = married ? read('other', 'the other parent’s pay') : null;
    typed = read('fsa', 'the FSA amount', 0);
    const limit = fsaLimitCents(year, filing);
    most = Math.min(limit, read('planMax', 'your plan’s limit', limit));
    const r = String(v.rate ?? '').trim().replace(/\s*%$/, '');
    if (r && !(/^\d+(\.\d+)?$/.test(r) && Number(r) <= 37)) throw { error: 'Type the federal tax rate as a number from 0 to 37, or leave it blank.', field: 'rate' };
    i = { year, filing, kids: Number(v.kids) >= 2 ? 2 : 1, income, care, pay, other, rate: r ? Number(r) : null };
    if (typed > most) {
      notes.push(`${whole(most)} is the most that can go into this FSA for ${year}, so that is what we used.`);
      typed = most;
    }
    if (typed > pay) {
      notes.push(`An FSA can’t take more than that parent’s pay, so we used ${whole(pay)}.`);
      typed = pay;
    }
  } catch (e) {
    if (e.error) return e;
    throw e;
  }

  const yours = outcome(i, typed);
  const creditOnly = outcome(i, 0);
  // Try every $100, plus the amounts where a limit bites. Ties go to less FSA money.
  const top = Math.min(most, i.care, i.pay);
  const tries = new Set([0, top, typed, Math.min(top, i.other ?? top), Math.min(top, Math.floor(i.pay / 2))]);
  for (let f = 10_000; f < top; f += 10_000) tries.add(f);
  let best = creditOnly;
  for (const f of [...tries].sort((a, b) => a - b)) {
    const o = outcome(i, f);
    if (o.total > best.total + 100) best = o;
  }
  const full = outcome(i, top);
  const kind = best.total < 100 ? 'neither' : best.fsa === 0 ? 'credit' : best.credit < 100 ? 'fsa' : 'both';
  return {
    ...i, notes, typed, most, yours, creditOnly, best, kind,
    lowPay: Math.min(i.pay, i.other ?? Infinity),
    /** How far the best choice is ahead of the nearest simple one: all credit, or as much FSA as allowed. */
    lead: best.total - Math.max(...[creditOnly, full].filter((o) => o.fsa !== best.fsa).map((o) => o.total), 0),
    rateUsed: i.rate ?? topRate(year, filing, i.income),
    fsaPct: full.fsa ? (full.fsaSaving / full.fsa) * 100 : 0,
    // The Child Tax Credit can be paid out when tax runs low, so a lower tax bill is worth less than it looks.
    lowTax: incomeTax(year, filing, i.income) - TAX_YEARS[year].ctc * 100 * i.kids < Math.max(creditOnly.credit, best.incomeTaxSaved + best.credit),
  };
}

export const whole = (cents) => fmtMoney(Math.round(cents / 100) * 100, { whole: true });
const percent = (n) => `${Math.round(n * 10) / 10}%`;

/** The answer and the reason, one sentence each. */
export function verdict(r) {
  const { best, creditOnly: c } = r;
  if (r.kind === 'neither') {
    const noPay = r.pay === 0 || r.other === 0;
    return {
      answer: 'Neither one saves you anything with these numbers.',
      why: noPay ? `${r.other === null ? 'You need' : 'Both parents need'} earned income for either one, apart from the rule for full-time students and spouses who can’t care for themselves.` : 'Check the care costs and income. The credit can’t be more than the income tax you owe.',
    };
  }
  if (r.kind === 'credit') {
    return {
      answer: `The credit saves more: about ${whole(best.total)}, with nothing in the FSA.`,
      why: `The credit gives back ${c.creditPct}% of ${whole(c.creditable)} of care${r.fsaPct ? `, while FSA money would save about ${percent(r.fsaPct)}, and each tax-free FSA dollar uses up a dollar of the credit’s ${whole(c.cap)} cap` : ''}.`,
    };
  }
  const higher = r.fsaPct >= c.creditPct;
  if (r.kind === 'fsa') {
    let why = `Each FSA dollar saves about ${percent(r.fsaPct)}, more than the credit’s ${c.creditPct}%.`;
    if (r.filing === 'mfs') why = 'Married couples filing separately usually can’t take the credit, so the FSA is the only saving.';
    else if (!higher && c.creditCut) why = `The credit can’t be more than the income tax you owe, while FSA money also skips Social Security and Medicare tax.`;
    else if (!higher) why = `The credit’s ${c.creditPct}% rate is higher, but it covers only ${whole(c.creditable)} of care, while the FSA covers ${whole(best.excluded)}.`;
    return { answer: `The FSA saves more: about ${whole(best.total)}, with ${whole(best.fsa)} put in.`, why };
  }
  let why = 'With these numbers, a split beats putting all of the care under either one.';
  if (r.lowPay <= best.excluded && r.lowPay <= best.creditable) why = `The lower pay limits each one to ${whole(r.lowPay)} of care, but they are counted separately, so you can use both.`;
  else if (higher) why = `Each FSA dollar saves about ${percent(r.fsaPct)} against the credit’s ${c.creditPct}%, and ${whole(best.creditable)} of care is still left for the credit.`;
  else if (c.creditCut) why = 'The credit alone would be more than the income tax you owe, and FSA money also skips Social Security and Medicare tax.';
  else if (best.creditPct > c.creditPct) why = 'FSA money lowers the income that sets the credit’s percentage, and here that lifts it a step.';
  return { answer: `Using both saves the most: about ${whole(best.total)}, with ${whole(best.fsa)} in the FSA and the credit on the rest.`, why };
}

if (typeof document !== 'undefined') {
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const form = document.getElementById('fsa-calc');
  const said = document.getElementById('fsa-answer');
  const out = document.getElementById('fsa-out');
  const table = (rows) => {
    const body = el('tbody');
    for (const [label, value, strong] of rows) {
      const tr = el('tr');
      for (const text of [label, value]) {
        const td = el('td', strong ? undefined : text);
        if (strong) td.append(el('strong', text));
        tr.append(td);
      }
      body.append(tr);
    }
    const t = el('table');
    t.append(body);
    return t;
  };

  const draw = () => {
    const v = Object.fromEntries(new FormData(form));
    const married = v.filing === 'mfj' || v.filing === 'mfs';
    document.getElementById('f-other-box').hidden = !married;
    document.getElementById('f-income-label').textContent = v.filing === 'mfs' ? 'Income on your own return ($ a year)' : 'Household income ($ a year)';
    document.getElementById('f-pay-label').textContent = married ? 'Pay: parent with the FSA ($)' : 'Your pay ($, blank if it’s all your income)';
    const r = compare(v);
    for (const f of form.elements) f.removeAttribute('aria-invalid');
    out.replaceChildren();
    said.replaceChildren();
    if (r.error) {
      form.elements[r.field]?.setAttribute('aria-invalid', 'true');
      said.append(r.error);
      return;
    }
    const { answer, why } = verdict(r);
    said.append(el('strong', answer), ` ${why}`);
    const y = r.yours;
    const best = { neither: 'Best choice', credit: 'Best: the credit alone', fsa: `Best: ${whole(r.best.fsa)} in the FSA`, both: `Best: ${whole(r.best.fsa)} in the FSA plus the credit` }[r.kind];
    out.append(table([
      [`FSA only, with ${whole(r.typed)} in it`, whole(y.fsaSaving)],
      ['Credit only, nothing in the FSA', whole(r.creditOnly.credit)],
      [`Your ${whole(r.typed)} FSA plus any credit left`, whole(y.total)],
      [best, whole(r.best.total), true],
    ]));
    const note = (t) => out.append(el('p', t, 'calc-note'));
    note('Federal savings for the year, estimated. State income tax isn’t included and can change the answer.');
    r.notes.forEach(note);
    if (r.kind !== 'neither' && r.lead >= 100 && r.lead < 5_000) note(`This is close: the best choice is only about ${whole(r.lead)} ahead, less than the error in an estimate like this.`);
    if (r.year === 2026) note('FSA amounts for 2026 are normally fixed by now. For a 2026 return, use the third line: your FSA plus any credit left.');
    if (r.lowTax) note('At this income, the Child Tax Credit and Earned Income Tax Credit can change what each choice is really worth. They aren’t included, so compare both ways in tax software before you decide.');
    if (y.forfeited) note(`You would lose ${whole(y.forfeited)}: the FSA holds more than your care costs. That loss is already taken off.`);
    if (y.taxed) note(`${whole(y.taxed)} of your FSA money would be taxed, because the tax-free part can’t be more than either parent’s pay.`);
    if (r.creditOnly.creditCut) note(`The credit alone stops at ${whole(r.creditOnly.taxOwed)}, our estimate of the income tax you owe.`);
    if (r.filing === 'mfs') note('If you lived apart for the last six months of the year, you may still be able to take the credit. The questions below cover it.');

    out.append(el('h3', 'How your FSA amount works out'));
    const rows = [
      [r.rate == null ? `Income tax saved (${r.rateUsed}% bracket, our estimate)` : `Income tax saved (at your ${r.rate}%)`, whole(y.incomeTaxSaved)],
      ['Social Security and Medicare tax saved', whole(y.payrollSaved)],
    ];
    if (r.filing !== 'mfs') {
      rows.push(
        [`Credit’s cap for ${r.kids > 1 ? 'two or more children' : 'one child'}`, whole(y.cap)],
        ['Cap left after your FSA money', whole(y.room)],
        ['Care the credit can still use', whole(y.creditable)],
        [`Credit on that, at ${y.creditPct}%`, whole(y.credit)],
      );
    }
    out.append(table(rows));
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}

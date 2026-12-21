/**
 * The calculator on /nanny-payday/nanny-tax-calculator/. Pay, overtime, limits
 * and taxes all come from the app's own estimate(); this file reads the boxes
 * and adds up what goes to the IRS. Nothing is sent or stored.
 */
import { estimate } from './domain/estimate.js';
import { money, moneyShort, parseHours, parseMoney } from './domain/numbers.js';
import { ADDITIONAL_MEDICARE_FROM, WORKWEEK_MINUTES, taxYear } from './domain/rules.js';

/** The year's answer from the five boxes as typed, in cents, or { error }. */
export function nannyTax({ year, rate, hours, weeks, familyPays }) {
  const rules = taxYear(Number(year));
  if (!rules) return { error: 'Pick 2026 or 2027.' };
  const amount = parseMoney(String(rate));
  if (!amount) return { error: 'Type the hourly rate in dollars, like 24 or 24.50.' };
  const minutes = parseHours(String(hours));
  if (!minutes) return { error: 'Type the hours in a normal week, like 45 or 37.5.' };
  const w = String(weeks).trim();
  if (!/^\d{1,2}$/.test(w) || Number(w) < 1 || Number(w) > 52) return { error: 'Type the weeks as a whole number from 1 to 52.' };
  const a = estimate({ year: rules.year, by: 'rate', amount, minutes, weeks: Number(w), overtime: 'over40', familyPays: Boolean(familyPays) });
  if (!a) return { error: 'Check the numbers above.' };
  // Both halves go to the IRS, whoever paid them.
  const irs = 2 * a.employer + a.futa;
  return {
    year: rules.year,
    weeks: Number(w),
    familyPays: Boolean(familyPays),
    threshold: rules.ficaThreshold,
    overtimeMinutes: Math.max(0, minutes - WORKWEEK_MINUTES),
    weekGross: a.weekGross,
    wages: a.yearGross,
    met: !a.underLimit,
    employerShare: a.employer,
    nannyShare: a.employer,
    futa: a.futa,
    yearCost: a.yearCost,
    irs,
    // Rounded up, so the weeks always add up to enough.
    setAside: Math.ceil(irs / Number(w)),
    overMedicare: a.yearGross > ADDITIONAL_MEDICARE_FROM,
  };
}

if (typeof document !== 'undefined') {
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const form = document.getElementById('nanny-calc');
  const out = document.getElementById('nanny-out');

  const draw = () => {
    const r = nannyTax({ year: form.year.value, rate: form.rate.value, hours: form.hours.value, weeks: form.weeks.value, familyPays: form.covers.value === 'yes' });
    out.replaceChildren();
    if (r.error) {
      out.append(el('p', r.error, 'calc-answer'));
      return;
    }
    const answer = el('p', `Total cost for ${r.year}: `, 'calc-answer');
    answer.append(el('strong', money(r.yearCost)));
    out.append(answer);
    const limit = moneyShort(r.threshold);
    const rows = [
      ['Yearly wages', money(r.wages)],
      [`Reaches the ${limit} limit for Social Security and Medicare?`, r.met ? 'Yes' : 'No'],
      ['Your share of Social Security and Medicare', money(r.employerShare)],
      [r.familyPays ? 'Nanny’s share, paid by you' : 'Nanny’s share, taken out of their pay', money(r.nannyShare)],
      ['Federal unemployment tax (FUTA)', money(r.futa)],
      ['Total yearly cost to you', money(r.yearCost)],
      ['Set aside for the IRS each week', money(r.setAside)],
    ];
    const tbody = el('tbody');
    rows.forEach(([label, value], i) => {
      const tr = el('tr');
      const strong = i >= rows.length - 2;
      const [a, b] = [el('td', strong ? undefined : label), el('td', strong ? undefined : value)];
      if (strong) {
        a.append(el('strong', label));
        b.append(el('strong', value));
      }
      tr.append(a, b);
      tbody.append(tr);
    });
    const table = el('table');
    table.append(tbody);
    out.append(table);

    const note = (t) => out.append(el('p', t, 'calc-note'));
    if (r.overtimeMinutes) note(`Each week is ${money(r.weekGross)} before taxes, with time and a half after 40 hours.`);
    if (!r.met) note(`Wages are ${money(r.threshold - r.wages)} under the limit, so no Social Security or Medicare tax is due. At ${limit} it is due on all of the year’s pay, back to the first dollar.`);
    else if (r.familyPays) note('You take nothing out of their pay for Social Security and Medicare. What you cover counts as pay for their income tax.');
    else note('Their share is part of the yearly wages, so it isn’t added to your cost again. You hold it back from each check and send it in with yours.');
    if (r.irs) note(`The weekly amount covers ${[r.met && 'both shares', r.futa && 'FUTA'].filter(Boolean).join(' and ')}: ${money(r.irs)} for the year over ${r.weeks} ${r.weeks === 1 ? 'week' : 'weeks'}.`);
    if (r.overMedicare) note('Above $200,000 in wages, you must also withhold a 0.9% Additional Medicare Tax from their pay. It isn’t included here.');
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}

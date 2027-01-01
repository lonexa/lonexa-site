/**
 * /tubkeeper/bromine-calculator/: sodium bromide after a refill, and chlorine
 * granules to bring a low reading up. The second is the Tubkeeper app's own
 * sanitiserDose(). The first is the product label's rate. Nothing is sent or stored.
 */
import { PRODUCTS, formatGrams, sanitiserDose } from './chemistry.js';
import { el, live, para } from '../dom.js';

/** Label rate: half an ounce of sodium bromide for each 100 gallons, for a 30 ppm reserve. */
export const BROMIDE_OZ_PER_100_GAL = 0.5;
export const BROMIDE_PPM = 30;
/** CDC: above this, ask before getting in. */
export const CDC_LOW = 4;
export const CDC_HIGH = 8;

export const bromideOunces = (gallons) => (gallons / 100) * BROMIDE_OZ_PER_100_GAL;

const num = (typed) => {
  const t = String(typed ?? '').trim();
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
};

export function bromine({ gallons, now, aim, strength }) {
  const [g, n, a, s] = [gallons, now, aim, strength].map(num);
  if (g === null || g < 50 || g > 5000) return { problem: 'Type your tub’s size in US gallons, from 50 to 5000.' };
  const bromide = bromideOunces(g);
  if (n === null) return { bromide, problem: 'Type the bromine reading from your strip. If it shows none, type 0.' };
  if (a === null || a < CDC_LOW || a > CDC_HIGH) return { bromide, problem: `Aim for a number from ${CDC_LOW} to ${CDC_HIGH} ppm, CDC’s range for bromine.` };
  if (s === null || s < 10 || s > 100) return { bromide, problem: 'Type the available chlorine percent from your label, like 56.' };
  if (n > CDC_HIGH) return { bromide, high: true };
  return { bromide, dose: sanitiserDose({ gallons: g, sanitiser: 'bromine', current: n, target: a, strength: s / 100 }) };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('bromine-calc');
  const out = document.getElementById('bromine-out');
  live(form, () => {
    const r = bromine(Object.fromEntries(new FormData(form)));
    out.replaceChildren();
    if (r.high) out.append(para([['b', `Add nothing. That is above ${CDC_HIGH} ppm.`], ' Stay out, take the floater out, leave the cover open with the jets on, and test again.'], 'calc-answer'));
    else if (r.problem) out.append(el('p', r.problem));
    else if (!r.dose) out.append(el('p', 'Nothing to add: the reading is already where you are aiming.', 'calc-answer'));
    else {
      out.append(
        para([['b', `${formatGrams(r.dose.grams)} (${r.dose.ounces.toFixed(2)} oz)`], ` of ${PRODUCTS.dichlor.name.toLowerCase()}, to take bromine from ${r.dose.from} to ${r.dose.to} ppm.`], 'calc-answer'),
        el('p', 'This works only if the water already has a bromide reserve. Add it, run the jets 15 minutes, test again.', 'calc-note'),
      );
      const ol = el('ol', '', 'working');
      for (const line of r.dose.working) ol.append(el('li', line));
      out.append(ol);
    }
    if (r.bromide) out.append(para(['Just refilled? First add ', ['b', `${r.bromide.toFixed(2)} oz of sodium bromide`], ', once per fill, for the reserve. Check your bottle: some are weaker.'], 'calc-note'));
  });
}

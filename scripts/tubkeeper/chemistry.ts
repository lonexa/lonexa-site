/**
 * Dose arithmetic. Pure, and every figure is shown to the owner with its working.
 *
 * Nothing here is a lookup table from a chemical brand. Each dose is worked
 * out from what the product is (its molar mass and how much of the bag is the
 * active chemical, read off the owner's own label) and from the tub's volume,
 * so 350 gallons and 600 gallons get genuinely different answers. That is the
 * gap the research found: pool apps scale a 20,000 gallon rule down and get a
 * tub wrong.
 *
 * Checked against the industry rules of thumb in `chemistry.test.ts`: 1.4 lb
 * of bicarbonate per 10,000 gallons per 10 ppm of alkalinity, about 2.1 lb of
 * dry acid per 10,000 gallons per 10 ppm the other way, and 2.4 oz of dichlor
 * per 10,000 gallons per 1 ppm of chlorine.
 *
 * ## What is deliberately not modelled
 *
 * Borates, and carbon dioxide leaving the water while the jets run. Both push
 * pH upward after a dose, never downward, so ignoring them errs towards too
 * little acid rather than too much. Every dose is capped (see `CAPS`) and the
 * screen tells the owner to add it, run the jets, and test again.
 */

import { LITRES_PER_GALLON, toCelsius, type Units } from './units.ts';

export { LITRES_PER_GALLON };
export const GRAMS_PER_OUNCE = 28.349523125;

/** mg/L of CaCO3 that one milliequivalent per litre of alkalinity reads as. */
const CACO3_PER_MEQ = 50.043;

export type ProductId = 'dichlor' | 'dryAcid' | 'sodaAsh' | 'bicarb' | 'calciumChloride';

export interface Product {
  id: ProductId;
  /** What it says on the tub. */
  name: string;
  /** The chemical, for the working. */
  chemical: string;
  /** What the owner checks their label against. */
  strengthLabel: string;
  /** Default fraction of the product that is the active chemical. */
  defaultStrength: number;
}

export const PRODUCTS: Record<ProductId, Product> = {
  dichlor: {
    id: 'dichlor',
    name: 'Chlorine granules (dichlor)',
    chemical: 'sodium dichloroisocyanurate',
    strengthLabel: 'available chlorine',
    defaultStrength: 0.56,
  },
  dryAcid: {
    id: 'dryAcid',
    name: 'pH down (dry acid)',
    chemical: 'sodium bisulfate',
    strengthLabel: 'sodium bisulfate',
    defaultStrength: 0.932,
  },
  sodaAsh: {
    id: 'sodaAsh',
    name: 'pH up (soda ash)',
    chemical: 'sodium carbonate',
    strengthLabel: 'sodium carbonate',
    defaultStrength: 1,
  },
  bicarb: {
    id: 'bicarb',
    name: 'Alkalinity up (bicarbonate)',
    chemical: 'sodium bicarbonate',
    strengthLabel: 'sodium bicarbonate',
    defaultStrength: 1,
  },
  calciumChloride: {
    id: 'calciumChloride',
    name: 'Calcium hardness up',
    chemical: 'calcium chloride dihydrate',
    strengthLabel: 'calcium chloride',
    defaultStrength: 0.77,
  },
};

export type Strengths = Record<ProductId, number>;

export function defaultStrengths(): Strengths {
  return Object.fromEntries(
    Object.values(PRODUCTS).map((p) => [p.id, p.defaultStrength]),
  ) as Strengths;
}

/** Molar masses, g/mol. */
const MOLAR = {
  NaHSO4: 120.06,
  Na2CO3: 105.99,
  NaHCO3: 84.007,
  CaCl2: 110.98,
  Cl2: 70.906,
  Br2: 159.808,
  CYA: 129.07,
};

/**
 * One ppm of free chlorine oxidises enough bromide to read as this much
 * bromine. Mass ratio of Br2 to Cl2, mole for mole. This is how a bromine tub
 * with a bromide bank is brought back up quickly with chlorine granules.
 */
export const BROMINE_PER_CHLORINE = MOLAR.Br2 / MOLAR.Cl2;

/**
 * Each ppm of chlorine from dichlor also leaves this much cyanuric acid behind:
 * one cyanurate per two available chlorines.
 */
export const CYA_PER_CHLORINE_FROM_DICHLOR = MOLAR.CYA / (2 * MOLAR.Cl2);

export function litres(gallons: number): number {
  return gallons * LITRES_PER_GALLON;
}

export function toOunces(grams: number): number {
  return grams / GRAMS_PER_OUNCE;
}

// ---------------------------------------------------------------------------
// Carbonate chemistry, for pH.
//
// Closed system over the minutes a dose takes to mix: total carbonate stays
// put, alkalinity moves by whatever the product adds or removes, and the new
// pH follows. Constants vary with temperature, and a tub is at 100°F rather
// than a pool's 80°F, so they are computed for the reading's own temperature.
// ---------------------------------------------------------------------------

const CYA_PKA = 6.88;

function kelvin(tempF: number): number {
  return ((tempF - 32) * 5) / 9 + 273.15;
}

/**
 * First and second dissociation constants of carbonic acid, Plummer and
 * Busenberg (1982), and the ion product of water, Harned and Owen.
 */
export function carbonateConstants(tempF: number) {
  const T = kelvin(tempF);
  const log10T = Math.log10(T);
  const logK1 = -356.3094 - 0.06091964 * T + 21834.37 / T + 126.8339 * log10T - 1684915 / (T * T);
  const logK2 = -107.8871 - 0.03252849 * T + 5151.79 / T + 38.92561 * log10T - 563713.9 / (T * T);
  const logKw = -4470.99 / T + 6.0875 - 0.01706 * T;
  return { K1: 10 ** logK1, K2: 10 ** logK2, Kw: 10 ** logKw };
}

interface Water {
  ph: number;
  /** Total alkalinity as read off a strip, ppm as CaCO3. */
  ta: number;
  cya: number;
  tempF: number;
}

/** Equivalents per litre of alkalinity a carbonate system carries at a pH. */
function carbonateTerms(ph: number, tempF: number) {
  const { K1, K2, Kw } = carbonateConstants(tempF);
  const H = 10 ** -ph;
  const D = H * H + K1 * H + K1 * K2;
  const beta = (K1 * H + 2 * K1 * K2) / D;
  return { beta, water: Kw / H - H };
}

/** Cyanurate alkalinity at a pH, eq/L. Strips read it as part of TA. */
function cyanurateEq(cya: number, ph: number): number {
  const molar = cya / 1000 / MOLAR.CYA;
  return molar / (1 + 10 ** (CYA_PKA - ph));
}

function totalCarbonate(w: Water): number {
  const alkEq = w.ta / CACO3_PER_MEQ / 1000;
  const carbonateAlk = alkEq - cyanurateEq(w.cya, w.ph);
  const { beta, water } = carbonateTerms(w.ph, w.tempF);
  return Math.max(0, (carbonateAlk - water) / beta);
}

/** Acid, eq/L, that takes the water from its pH to `toPh`. */
export function acidDemand(w: Water, toPh: number): number {
  const ct = totalCarbonate(w);
  const before = carbonateTerms(w.ph, w.tempF);
  const after = carbonateTerms(toPh, w.tempF);
  const carb = ct * (before.beta - after.beta) + (before.water - after.water);
  const cy = cyanurateEq(w.cya, w.ph) - cyanurateEq(w.cya, toPh);
  return Math.max(0, carb + cy);
}

/** Sodium carbonate, mol/L, that takes the water from its pH up to `toPh`. */
export function sodaAshDemand(w: Water, toPh: number): number {
  const ct = totalCarbonate(w);
  const alk = w.ta / CACO3_PER_MEQ / 1000;
  const after = carbonateTerms(toPh, w.tempF);
  const need = ct * after.beta + after.water + cyanurateEq(w.cya, toPh) - alk;
  return Math.max(0, need / (2 - after.beta));
}

// ---------------------------------------------------------------------------
// Doses
// ---------------------------------------------------------------------------

/**
 * The most one dose is allowed to move a reading. A bigger correction is split
 * into rounds with a test between them. Small steps cost an extra test strip;
 * overshooting costs a drain, or a burn.
 */
export const CAPS = {
  phStep: 0.4,
  taUp: 40,
  taDown: 20,
  chUp: 100,
} as const;

export interface Dose {
  product: ProductId;
  grams: number;
  ounces: number;
  /** Where the dose is meant to take the reading. */
  from: number;
  to: number;
  /** True when a cap stopped short of the aim. Another round will be needed. */
  capped: boolean;
  /** Plain-language working, one line each, in the order it was done. */
  working: string[];
  /** Side effects worth saying, such as "also raises alkalinity by 6 ppm". */
  sideEffects: string[];
}

function round(n: number, places = 1): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

function finish(
  product: ProductId,
  grams: number,
  from: number,
  to: number,
  capped: boolean,
  working: string[],
  sideEffects: string[] = [],
): Dose {
  return {
    product,
    grams: round(grams, 1),
    ounces: round(toOunces(grams), 2),
    from,
    to,
    capped,
    working,
    sideEffects,
  };
}

const pct = (s: number) => `${round(s * 100, 1)}%`;
/** The volume line of the working. Litres are what the sum uses, so metric starts there. */
const fmtL = (gallons: number, units: Units) =>
  units === 'metric' ? `${round(litres(gallons), 0)} L` : `${Math.round(gallons)} gal = ${round(litres(gallons), 0)} L`;
const fmtT = (tempF: number, units: Units) => (units === 'metric' ? `${toCelsius(tempF)}°C` : `${Math.round(tempF)}°F`);

/**
 * How a dose words its working. `units` never touches an amount: the sum runs
 * on the stored gallons and °F either way.
 */
interface Wording {
  units?: Units;
}

/**
 * Chlorine granules to bring free chlorine (or, in a bromine tub, bromine)
 * from `current` to `target`.
 */
export function sanitiserDose(args: {
  gallons: number;
  sanitiser: 'chlorine' | 'bromine';
  current: number;
  target: number;
  strength: number;
} & Wording): Dose | null {
  const { gallons, sanitiser, current, target, strength, units = 'us' } = args;
  if (target <= current || strength <= 0) return null;
  const L = litres(gallons);
  const rise = target - current;
  const chlorinePpm = sanitiser === 'bromine' ? rise / BROMINE_PER_CHLORINE : rise;
  const chlorineGrams = (chlorinePpm * L) / 1000;
  const grams = chlorineGrams / strength;
  const working = [
    `${fmtL(gallons, units)}`,
    sanitiser === 'bromine'
      ? `Raise bromine ${round(rise)} ppm. Chlorine turns bromide into bromine, 1 ppm into ${round(BROMINE_PER_CHLORINE, 2)} ppm, so ${round(chlorinePpm, 2)} ppm of chlorine`
      : `Raise free chlorine ${round(rise)} ppm`,
    `${round(chlorinePpm, 2)} mg/L × ${round(L, 0)} L = ${round(chlorineGrams, 2)} g of chlorine`,
    `÷ ${pct(strength)} available chlorine = ${round(grams, 1)} g of granules`,
  ];
  const cya = chlorinePpm * CYA_PER_CHLORINE_FROM_DICHLOR;
  return finish('dichlor', grams, current, target, false, working, [
    `Leaves about ${round(cya, 1)} ppm of cyanuric acid behind`,
  ]);
}

export function phDownDose(args: Water & Wording & { gallons: number; target: number; strength: number }): Dose | null {
  const { gallons, target, strength, units = 'us', ...water } = args;
  if (target >= water.ph || strength <= 0) return null;
  const to = Math.max(target, water.ph - CAPS.phStep);
  const eq = acidDemand(water, to);
  const L = litres(gallons);
  const grams = (eq * L * MOLAR.NaHSO4) / strength;
  const taDrop = eq * 1000 * CACO3_PER_MEQ;
  return finish(
    'dryAcid',
    grams,
    water.ph,
    round(to, 2),
    to > target,
    [
      `${fmtL(gallons, units)}, at ${fmtT(water.tempF, units)}, alkalinity ${water.ta} ppm${water.cya ? `, cyanuric acid ${water.cya} ppm` : ''}`,
      `pH ${water.ph} → ${round(to, 2)} takes ${round(eq * 1e6, 0)} µmol of acid per litre`,
      `× ${round(L, 0)} L × ${MOLAR.NaHSO4} g/mol = ${round(eq * L * MOLAR.NaHSO4, 1)} g of sodium bisulfate`,
      `÷ ${pct(strength)} on the label = ${round(grams, 1)} g`,
    ],
    [`Also lowers alkalinity by about ${round(taDrop, 0)} ppm`],
  );
}

export function phUpDose(args: Water & Wording & { gallons: number; target: number; strength: number }): Dose | null {
  const { gallons, target, strength, units = 'us', ...water } = args;
  if (target <= water.ph || strength <= 0) return null;
  const to = Math.min(target, water.ph + CAPS.phStep);
  const mol = sodaAshDemand(water, to);
  const L = litres(gallons);
  const grams = (mol * L * MOLAR.Na2CO3) / strength;
  const taRise = 2 * mol * 1000 * CACO3_PER_MEQ;
  return finish(
    'sodaAsh',
    grams,
    water.ph,
    round(to, 2),
    to < target,
    [
      `${fmtL(gallons, units)}, at ${fmtT(water.tempF, units)}, alkalinity ${water.ta} ppm${water.cya ? `, cyanuric acid ${water.cya} ppm` : ''}`,
      `pH ${water.ph} → ${round(to, 2)} takes ${round(mol * 1e6, 0)} µmol of sodium carbonate per litre`,
      `× ${round(L, 0)} L × ${MOLAR.Na2CO3} g/mol = ${round(mol * L * MOLAR.Na2CO3, 1)} g`,
      `÷ ${pct(strength)} on the label = ${round(grams, 1)} g`,
    ],
    [`Also raises alkalinity by about ${round(taRise, 0)} ppm`],
  );
}

export function alkalinityUpDose(args: Wording & { gallons: number; current: number; target: number; strength: number }): Dose | null {
  const { gallons, current, target, strength, units = 'us' } = args;
  if (target <= current || strength <= 0) return null;
  const to = Math.min(target, current + CAPS.taUp);
  const meq = (to - current) / CACO3_PER_MEQ;
  const L = litres(gallons);
  const grams = (meq * L * MOLAR.NaHCO3) / 1000 / strength;
  return finish('bicarb', grams, current, to, to < target, [
    `${fmtL(gallons, units)}`,
    `Raise alkalinity ${round(to - current, 0)} ppm = ${round(meq, 3)} meq/L`,
    `× ${round(L, 0)} L × ${MOLAR.NaHCO3} mg/mmol = ${round((meq * L * MOLAR.NaHCO3) / 1000, 1)} g of sodium bicarbonate`,
    strength === 1 ? 'Pure bicarbonate, nothing to adjust' : `÷ ${pct(strength)} on the label = ${round(grams, 1)} g`,
  ], ['Nudges pH up a little too']);
}

export function alkalinityDownDose(args: Wording & { gallons: number; current: number; target: number; strength: number }): Dose | null {
  const { gallons, current, target, strength, units = 'us' } = args;
  if (target >= current || strength <= 0) return null;
  const to = Math.max(target, current - CAPS.taDown);
  const meq = (current - to) / CACO3_PER_MEQ;
  const L = litres(gallons);
  const grams = (meq * L * MOLAR.NaHSO4) / 1000 / strength;
  return finish('dryAcid', grams, current, to, to > target, [
    `${fmtL(gallons, units)}`,
    `Lower alkalinity ${round(current - to, 0)} ppm = ${round(meq, 3)} meq/L of acid`,
    `× ${round(L, 0)} L × ${MOLAR.NaHSO4} mg/mmol = ${round((meq * L * MOLAR.NaHSO4) / 1000, 1)} g of sodium bisulfate`,
    `÷ ${pct(strength)} on the label = ${round(grams, 1)} g`,
  ], ['pH will drop too. Run the jets with the cover open to bring it back up, then test again']);
}

export function hardnessUpDose(args: Wording & { gallons: number; current: number; target: number; strength: number }): Dose | null {
  const { gallons, current, target, strength, units = 'us' } = args;
  if (target <= current || strength <= 0) return null;
  const to = Math.min(target, current + CAPS.chUp);
  // Hardness reads as CaCO3 (100.09 g/mol); calcium chloride brings one Ca.
  const mmol = (to - current) / 100.09;
  const L = litres(gallons);
  const grams = (mmol * L * MOLAR.CaCl2) / 1000 / strength;
  return finish('calciumChloride', grams, current, to, to < target, [
    `${fmtL(gallons, units)}`,
    `Raise hardness ${round(to - current, 0)} ppm as CaCO3 = ${round(mmol, 3)} mmol/L of calcium`,
    `× ${round(L, 0)} L × ${MOLAR.CaCl2} mg/mmol = ${round((mmol * L * MOLAR.CaCl2) / 1000, 1)} g of calcium chloride`,
    `÷ ${pct(strength)} on the label = ${round(grams, 1)} g`,
  ]);
}

/** "8.1 g", "34 g", "1.2 kg": precise when small, readable when large. */
export function formatGrams(grams: number): string {
  if (grams >= 1000) return `${(grams / 1000).toFixed(2)} kg`;
  if (grams >= 100) return `${Math.round(grams)} g`;
  return `${grams.toFixed(1)} g`;
}

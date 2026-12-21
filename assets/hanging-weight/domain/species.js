// The app's src/domain/species.ts with type annotations stripped by
// scripts/hanging-weight-calculator.mjs. Do not edit.
/**
 * The four animals this app knows, and the percentages it starts each one with.
 * They are starting points a farmer overwrites with their own numbers, and
 * everything worked out from them is labelled an estimate.
 *
 * Read on 2026-12-19:
 *   beef  jefferson.osu.edu "Selling and Pricing Freezer Beef"
 *   pork  livestock.extension.wisc.edu, how-much-meat-should-a-hog-yield (70% and 67% in its example)
 *   lamb  livestock.extension.wisc.edu, how-much-meat-should-a-lamb-yield (52% unshorn; 70% in its example)
 *   goat  ccfruitandnuts.ucanr.edu 341762.pdf (60 lb x 50% x 60%)
 */
export const SPECIES = {
  beef: { label: 'Beef', one: 'steer', hangingPct: 60, takeHomePct: 62 },
  pork: { label: 'Pork', one: 'hog', hangingPct: 70, takeHomePct: 67 },
  lamb: { label: 'Lamb', one: 'lamb', hangingPct: 52, takeHomePct: 70 },
  goat: { label: 'Goat', one: 'goat', hangingPct: 50, takeHomePct: 60 },
}         ;

                                           
export const SPECIES_KEYS = Object.keys(SPECIES)             ;

/**
 * One formatter for every mileage and day count, kept for the life of the app.
 * `n.toLocaleString('en-US')` gives the same text but builds a new formatter on
 * every call, which on Android makes a long list slow to draw.
 */
const WHOLE = new Intl.NumberFormat('en-US');

/** 36000 -> "36,000" */
export const grouped = (n: number): string => WHOLE.format(n);

// The app's src/domain/pay.ts with type annotations stripped by
// scripts/nanny-payday-calculator.mjs. Do not edit.
/**
 * Hours to gross pay. Pure.
 *
 * Overtime is settled one 7-day week at a time, because two weeks can't be
 * averaged. `typed` is for states with their own rule: the family says how many
 * hours were overtime.
 */
import { WORKWEEK_MINUTES } from './rules.js';
























export function workGross(w      )        {
  const all = w.weeks.reduce((a, b) => a + b, 0);
  const over40 = w.weeks.reduce((a, b) => a + Math.max(0, b - WORKWEEK_MINUTES), 0);
  const overtimeMin = w.overtime === 'none' ? 0 : w.overtime === 'typed' ? Math.min(w.typedOvertime, all) : over40;
  const regularMin = all - overtimeMin;
  const regularPay = Math.round((w.rate * regularMin) / 60);
  const overtimePay = Math.round((w.rate * 3 * overtimeMin) / 120);
  const required = Math.min(overtimeMin, over40);
  return { regularMin, overtimeMin, regularPay, overtimePay, otherPay: w.otherPay, gross: regularPay + overtimePay + w.otherPay, premium: Math.round((w.rate * required) / 120) };
}

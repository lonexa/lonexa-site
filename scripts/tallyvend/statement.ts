/**
 * The commission statement a site owner gets for a month, as HTML for
 * expo-print to turn into a PDF. (Pro.)
 *
 * One line per machine at the site: what it took in, what the commission was
 * worked out on and the commission itself, then the total, the terms in words
 * and whether it has been paid. The numbers are the ledger's, so the
 * statement always agrees with the app.
 *
 * Pure: builds a string. Tested with node --test.
 */
import { describeTerms, monthLabel, type MachineMonth, type Terms } from './ledger.ts';

export interface StatementInput {
  businessName: string | null;
  locationName: string;
  address: string | null;
  month: string;
  terms: Terms;
  /** Machine-months for this site and month, in route order. */
  rows: readonly MachineMonth[];
  labels: ReadonlyMap<string, string>;
  paidOn: string | null;
  paidCents: number;
  money: (cents: number) => string;
  generatedOn: string;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function statementTotal(rows: readonly MachineMonth[]): number {
  return rows.reduce((s, r) => s + r.commissionCents, 0);
}

/**
 * The margin on every sheet of paper, in CSS pixels. A body margin only covers
 * the top of page 1 and the bottom of the last page, so print uses `@page`
 * and the body margin is for reading on a screen. iPhones take the margin as a
 * print option instead: `sharePdf` passes it.
 */
export const PAGE_MARGIN = 32;

export function statementHtml(s: StatementInput): string {
  const e = escapeHtml;
  const m = s.money;
  const total = statementTotal(s.rows);
  const pctKind = s.terms.kind === 'pct_gross' || s.terms.kind === 'pct_net';
  const basisHead = s.terms.kind === 'pct_net' ? 'Sales after card fees' : 'Gross sales';
  const head = pctKind
    ? `<tr><th>Machine</th><th>Cash</th><th>Card</th><th>${basisHead}</th><th>Commission</th></tr>`
    : `<tr><th>Machine</th><th>Cash</th><th>Card</th><th>Gross sales</th><th>${s.terms.kind === 'flat_monthly' ? 'Rent share' : 'Commission'}</th></tr>`;
  const body = s.rows
    .map((r) => {
      const label = e(s.labels.get(r.machineId) ?? 'Machine');
      const basis = pctKind ? r.basisCents : r.grossCents;
      return `<tr><td>${label}</td><td>${e(m(r.cashCents))}</td><td>${e(m(r.cardCents))}</td><td>${e(m(basis))}</td><td>${e(m(r.commissionCents))}</td></tr>`;
    })
    .join('');
  const paid =
    s.paidOn && s.paidCents > 0
      ? `<p class="paid">Paid ${e(m(s.paidCents))} on ${e(s.paidOn)}${s.paidCents < total ? `, ${e(m(total - s.paidCents))} still owed` : ''}.</p>`
      : `<p class="due">Not paid yet.</p>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${e(s.locationName)} commission, ${e(monthLabel(s.month))}</title>
<style>
@page{margin:${PAGE_MARGIN}px}@media screen{body{margin:${PAGE_MARGIN}px}}@media print{body{margin:0}}
body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:#1d1d1d;font-size:13px}
h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;font-weight:normal;color:#555;margin:0 0 20px}
table{border-collapse:collapse;width:100%;margin:16px 0}tr{break-inside:avoid}th,td{text-align:right;padding:6px 8px;border-bottom:1px solid #ddd}
th:first-child,td:first-child{text-align:left}th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#555}
tfoot td{font-weight:bold;border-top:2px solid #1d1d1d;border-bottom:none}.terms{color:#555}.paid{color:#1a6a3a}.due{color:#8a4b00}.paid,.due,.foot{break-before:avoid}
.foot{margin-top:32px;font-size:11px;color:#777}
</style></head><body>
<h1>Commission statement · ${e(monthLabel(s.month))}</h1>
<h2>${e(s.locationName)}${s.address ? ` · ${e(s.address)}` : ''}${s.businessName ? `<br>From ${e(s.businessName)}` : ''}</h2>
<p class="terms">Terms: ${e(describeTerms(s.terms, m))}.</p>
<table><thead>${head}</thead><tbody>${body || '<tr><td colspan="5">No machine was serviced this month.</td></tr>'}</tbody>
<tfoot><tr><td>Total</td><td>${e(m(sumOf(s.rows, 'cashCents')))}</td><td>${e(m(sumOf(s.rows, 'cardCents')))}</td><td>${e(m(pctKind ? sumOf(s.rows, 'basisCents') : sumOf(s.rows, 'grossCents')))}</td><td>${e(m(total))}</td></tr></tfoot></table>
${paid}
<p class="foot">Worked out from the collections recorded at each service visit. Prepared ${e(s.generatedOn)}.</p>
</body></html>`;
}

function sumOf(rows: readonly MachineMonth[], k: 'cashCents' | 'cardCents' | 'grossCents' | 'basisCents'): number {
  return rows.reduce((s, r) => s + r[k], 0);
}

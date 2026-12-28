/**
 * Makes the Word file on /tallyvend/vending-machine-contract-template/ from the
 * contract on that page, so the two can't say different things. Needs pandoc.
 *
 *   node scripts/tallyvend-contract.mjs
 *
 * The PDF beside it is the page printed with its own print styles.
 * scripts/tallyvend-contract.test.mjs checks the Word file against the page.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { profit, readForm } from '../assets/tallyvend/profit-calculator.js';
import { locationLedger } from './tallyvend/ledger.ts';
import { statementHtml, statementTotal } from './tallyvend/statement.ts';

const DIR = new URL('../tallyvend/vending-machine-contract-template/', import.meta.url);
export const DOCX = new URL('vending-machine-contract-template.docx', DIR);
export const PDF = new URL('vending-machine-contract-template.pdf', DIR);

/** What is inside the page's contract article, without the notes that explain each part (they don't print). */
export function contractHtml(page) {
  const start = page.indexOf('>', page.indexOf('<article class="contract"')) + 1;
  return page.slice(start, page.indexOf('</article>')).replace(/ *<p class="why">.*?<\/p>\n/g, '');
}

/** The made-up month in the commission table: the profit calculator's own starting numbers. */
const MONTH = {
  items: '200', price: '2.00', cost: '0.90', thrown: '5', cardShare: '60', cardFee: '6',
  share: '10', rent: '50', reader: '', other: '', machine: '', hours: '',
};
const DEALS = {
  gross10: { deal: 'pct_gross' },
  net10: { deal: 'pct_net' },
  gross20: { deal: 'pct_gross', share: '20' },
  gross30: { deal: 'pct_gross', share: '30' },
  rent50: { deal: 'flat_monthly' },
  none: { deal: 'none' },
};
const usd = (cents) => '$' + (cents / 100).toFixed(2);

/** The worked example: one made-up month at a gym with two machines, 10%, 6% card fee. */
const GYM = { snack: { cashCents: 21000, cardCents: 19000 }, drink: { cashCents: 13000, cardCents: 12000 } };

/** That month through the app's own ledger, and the statement the app would print from it. */
export function gymStatement(kind) {
  const terms = { kind, bps: 1000, flatCents: 0, cardFeeBps: 600 };
  const ids = Object.keys(GYM);
  const machines = ids.map((id, i) => ({ id, locationId: 'gym', label: id, routeOrder: i, meterStartCents: null, addedOn: '2026-11-01' }));
  const visits = ids.map((id) => ({ id, machineId: id, on: '2026-11-15', ...GYM[id], meterCents: null, lines: [] }));
  const rows = locationLedger({ id: 'gym', name: 'Gym', terms }, machines, visits, '2026-11');
  const labels = new Map(ids.map((id) => [id, id === 'snack' ? 'Snack machine' : 'Drink machine']));
  const html = statementHtml({
    businessName: null, locationName: 'Gym', address: null, month: '2026-11', terms, rows, labels,
    paidOn: null, paidCents: 0, money: usd, generatedOn: '2026-12-01',
  });
  return { rows, html };
}

/** Every amount marked data-calc on the page. */
export function figures() {
  const out = {};
  const months = {};
  for (const [key, deal] of Object.entries(DEALS)) {
    months[key] = profit(readForm({ ...MONTH, ...deal }).values);
    for (const f of ['sales', 'card', 'product', 'location', 'appProfit']) out[key + '.' + f] = usd(months[key][f]);
  }
  for (const [name, kind] of [['gross', 'pct_gross'], ['net', 'pct_net']]) {
    const { rows } = gymStatement(kind);
    const total = (f) => rows.reduce((t, r) => t + r[f], 0);
    const lines = [...rows, { machineId: 'total', cashCents: total('cashCents'), cardCents: total('cardCents'), basisCents: total('basisCents'), commissionCents: statementTotal(rows) }];
    for (const r of lines) for (const f of ['cash', 'card', 'basis', 'commission']) out[`statement.${name}.${r.machineId}.${f}`] = usd(r[f + 'Cents']);
  }
  const { gross10: low, gross20: high } = months;
  out['diff.location'] = usd(high.location - low.location);
  out['diff.percent'] = Math.round((1 - high.appProfit / low.appProfit) * 100) + '%';
  return out;
}

/** Lines round every cell, which pandoc's tables lack. */
const SIDES = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'];
const GRID = '<w:tblBorders>' + SIDES.map((side) => '<w:' + side + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>').join('') + '</w:tblBorders>';

/** Small black Arial, bold headings and ruled tables instead of pandoc's defaults. */
function referenceDoc(dir) {
  const file = join(dir, 'reference.docx');
  writeFileSync(file, execFileSync('pandoc', ['--print-default-data-file', 'reference.docx']));
  execFileSync('unzip', ['-q', '-o', file, 'word/styles.xml', '-d', dir]);
  const styles = join(dir, 'word/styles.xml');
  const xml = readFileSync(styles, 'utf8')
    .replace(/<w:color [^>]*>/g, '<w:color w:val="000000"/>')
    .replace(/<w:rFonts [^>]*>/g, '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/>')
    .replace(/(<w:sz(?:Cs)? w:val=")(\d+)"/g, (_, tag, size) => tag + Math.min(Number(size), 20) + '"')
    .replace(/<w:spacing w:before="180" w:after="180"/g, '<w:spacing w:before="40" w:after="60"')
    .replace(/<w:spacing w:before="160" w:after="80"/g, '<w:spacing w:before="120" w:after="20"')
    .replace(/w:styleId="Heading[23]">[\s\S]*?<w:rFonts [^>]*>/g, (tag) => tag + '<w:b/>')
    .replace(/w:styleId="Table">[\s\S]*?<w:tblInd [^>]*>/, (tag) => tag + GRID);
  writeFileSync(styles, xml);
  execFileSync('zip', ['-q', file, 'word/styles.xml'], { cwd: dir });
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = mkdtempSync(join(tmpdir(), 'contract-'));
  const html = contractHtml(readFileSync(new URL('index.html', DIR), 'utf8')).replace(/<\/?(span|label)[^>]*>/g, '');
  const args = ['-f', 'html', '-t', 'docx', '--reference-doc', referenceDoc(dir), '-o', fileURLToPath(DOCX)];
  execFileSync('pandoc', args, { input: html, env: { ...process.env, SOURCE_DATE_EPOCH: '1798329600' } });

  // US Letter with narrow margins, so it stays on two pages.
  execFileSync('unzip', ['-q', '-o', fileURLToPath(DOCX), 'word/document.xml', '-d', dir]);
  const body = join(dir, 'word/document.xml');
  const xml = readFileSync(body, 'utf8').replace(/<w:pg(Sz|Mar) [^>]*>/g, '');
  const paper = '<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="864" w:right="1008" w:bottom="864" w:left="1008" w:header="432" w:footer="432" w:gutter="0"/>';
  if (!xml.includes('</w:sectPr>')) throw new Error('no page settings in the Word file');
  writeFileSync(body, xml.replace('</w:sectPr>', paper + '</w:sectPr>'));
  execFileSync('zip', ['-q', fileURLToPath(DOCX), 'word/document.xml'], { cwd: dir });
  console.log('Wrote the Word file.');
}

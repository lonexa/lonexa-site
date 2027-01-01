/**
 * The printed pedigree, as HTML for expo-print to turn into a PDF.
 *
 * Pure, so `node --test` can check the escaping and the layout without a phone.
 * Laid out the way a paper pedigree is: the rabbit on the left, then parents,
 * grandparents and great-grandparents, sires above dams, each cell carrying ear
 * number, name, variety and weight. A blank ancestor prints as an empty ruled
 * cell rather than vanishing, because a judge or registrar reads a missing box
 * as "unknown", and a missing row as a mistake.
 *
 * Black on white with greys only: it is printed, often on a barn printer, and
 * nothing here should depend on colour.
 */
import { formatLongDay, type Day } from './dates.ts';
import type { Animal, Slot } from './pedigree.ts';
import type { Paper, WeightUnits } from './units.ts';
import { formatWeight } from './weight.ts';

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface PedigreeDoc {
  slots: readonly Slot[];
  /** The breeder's rabbitry name, printed at the top. */
  rabbitry: string;
  /** The subject's own details that do not belong in an ancestor cell. */
  subject: { bornOn: Day | null; breed: string | null; sex: 'doe' | 'buck' | null };
  printedOn: Day;
  /** Pounds and US Letter unless told otherwise. */
  units?: WeightUnits;
  paper?: Paper;
}

const ROLE: Record<string, string> = { subject: '', sire: 'Sire', dam: 'Dam' };

function cell(slot: Slot, units: WeightUnits): string {
  const a = slot.animal;
  const role = ROLE[slot.role] ?? '';
  if (!a) {
    return `<div class="role">${role}</div><div class="blank">&nbsp;</div>`;
  }
  const lines = [
    `<div class="role">${role}</div>`,
    `<div class="name">${escapeHtml([a.earNumber, a.name].filter(Boolean).join('  ') || 'Unnamed')}</div>`,
  ];
  const detail = [a.variety, formatWeight(a.weightOz, units)].filter(Boolean).join(' · ');
  if (detail) lines.push(`<div class="detail">${escapeHtml(detail)}</div>`);
  if (slot.generation > 0 && a.breed) lines.push(`<div class="detail">${escapeHtml(a.breed)}</div>`);
  if (a.kind === 'outside' && a.rabbitry) lines.push(`<div class="from">${escapeHtml(a.rabbitry)}</div>`);
  return lines.join('');
}

/**
 * The 8-row grid. Generation g spans 8 / 2^g rows, so the subject spans all
 * eight, each parent four, each grandparent two and each great-grandparent one.
 */
export function pedigreeHtml(doc: PedigreeDoc): string {
  const bySlot = new Map(doc.slots.map((s) => [s.position, s]));
  const generations = Math.max(...doc.slots.map((s) => s.generation));
  const rows = 2 ** generations;
  const subject = bySlot.get(1)?.animal ?? null;

  const body: string[] = [];
  for (let r = 0; r < rows; r++) {
    const cells: string[] = [];
    for (let g = 0; g <= generations; g++) {
      const span = rows / 2 ** g;
      if (r % span !== 0) continue;
      const position = 2 ** g + r / span;
      const slot = bySlot.get(position);
      if (!slot) continue;
      cells.push(`<td rowspan="${span}" class="g${g}">${cell(slot, doc.units ?? 'lb')}</td>`);
    }
    body.push(`<tr>${cells.join('')}</tr>`);
  }

  const facts = [
    doc.subject.breed,
    doc.subject.sex === 'doe' ? 'Doe' : doc.subject.sex === 'buck' ? 'Buck' : null,
    doc.subject.bornOn ? `Born ${formatLongDay(doc.subject.bornOn)}` : null,
  ].filter((x): x is string => Boolean(x));

  return `<!doctype html>
<html><head><meta charset="utf-8" />
<style>
  @page { size: ${doc.paper === 'a4' ? 'A4' : 'letter'} landscape; margin: 0.4in; }
  body { font-family: -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; color: black; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid black; padding-bottom: 6px; margin-bottom: 8px; }
  h1 { font-size: 20px; margin: 0; }
  .facts { font-size: 12px; color: dimgray; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  td { border: 1px solid gray; vertical-align: middle; padding: 4px 6px; font-size: 11px; }
  td.g0 { width: 22%; font-size: 13px; }
  .role { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: dimgray; }
  .name { font-weight: 600; }
  .detail, .from { color: dimgray; }
  .from { font-style: italic; }
  .blank { border-bottom: 1px solid silver; height: 14px; }
  footer { margin-top: 8px; font-size: 9px; color: gray; display: flex; justify-content: space-between; }
</style></head>
<body>
<header>
  <div><h1>${escapeHtml(subject ? [subject.earNumber, subject.name].filter(Boolean).join('  ') || 'Unnamed' : 'Unknown')}</h1>
  <div class="facts">${escapeHtml(facts.join(' · '))}</div></div>
  <div class="facts">${escapeHtml(doc.rabbitry)}</div>
</header>
<table>${body.join('\n')}</table>
<footer><span>Pedigree from the breeder's own records.</span><span>Printed ${escapeHtml(formatLongDay(doc.printedOn))}</span></footer>
</body></html>`;
}

/** A filename that sorts and survives a downloads folder: "pedigree-R12-daisy.pdf". */
export function pedigreeFilename(a: Pick<Animal, 'earNumber' | 'name'> | null): string {
  const raw = [a?.earNumber, a?.name].filter(Boolean).join('-') || 'rabbit';
  const safe = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `pedigree-${safe || 'rabbit'}.pdf`;
}
